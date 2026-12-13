import type { Clan, WorldState } from '../types'
import { getClan } from './clans'
import { canAfford, spendDevotion } from './devotion'
import { pushJournal } from './journal'
import { adjustRelation, ALLY_AT, getRelation, pairKey, stance, WAR_AT } from './relations'
import type { Stance } from './relations'
import { PEACE_VALUE } from './war'

/**
 * diplomacy.ts - the player's hand on clan politics.
 *
 * The god spends devotion to warm a pair, stir them into war, or force peace.
 * Relations themselves stay owned by relations.ts; this module only moves them
 * and records the intervention in the journal. No saved state is added.
 */
export const GIFT_COST = 10
export const GIFT_AMOUNT = 15
export const INCITE_COST = 10
export const INCITE_AMOUNT = -20
export const PEACE_COST = 15
/** How many pairs the diplomacy HUD lists (a 60-clan registry has 1770). */
export const PAIR_CAP = 8

export interface DiplomacyPair {
  a: Clan
  b: Clan
  value: number
  stance: Stance
}

/** Both clans must exist, be alive and be different. */
function livingPair(world: WorldState, a: string, b: string): { a: Clan; b: Clan } | null {
  if (!a || !b || a === b) return null
  const clanA = getClan(world, a)
  const clanB = getClan(world, b)
  if (!clanA || !clanB || clanA.extinctAt !== undefined || clanB.extinctAt !== undefined) return null
  return { a: clanA, b: clanB }
}

export function canGift(world: WorldState, a: string, b: string): boolean {
  if (!livingPair(world, a, b)) return false
  // Past the alliance line the stance cannot improve, so faith would be wasted.
  if (getRelation(world, a, b) >= ALLY_AT) return false
  return canAfford(world, 'faith', GIFT_COST)
}

export function giftClan(world: WorldState, a: string, b: string): boolean {
  if (!canGift(world, a, b)) return false
  const pair = livingPair(world, a, b)
  if (!pair || !spendDevotion(world, 'faith', GIFT_COST)) return false
  adjustRelation(world, a, b, GIFT_AMOUNT)
  pushJournal(world, {
    type: 'PLAYER_TOOL', textKey: 'diplomacyGift',
    data: { a: pair.a.name, b: pair.b.name },
  })
  return true
}

export function canIncite(world: WorldState, a: string, b: string): boolean {
  if (!livingPair(world, a, b)) return false
  // Already at war: there is nothing lower to push.
  if (getRelation(world, a, b) <= WAR_AT) return false
  return canAfford(world, 'fear', INCITE_COST)
}

export function inciteClan(world: WorldState, a: string, b: string): boolean {
  if (!canIncite(world, a, b)) return false
  const pair = livingPair(world, a, b)
  if (!pair || !spendDevotion(world, 'fear', INCITE_COST)) return false
  // Crossing WAR_AT also writes the "at war" line from adjustRelation.
  adjustRelation(world, a, b, INCITE_AMOUNT)
  pushJournal(world, {
    type: 'PLAYER_TOOL', textKey: 'diplomacyIncite',
    data: { a: pair.a.name, b: pair.b.name },
  })
  return true
}

export function canBrokerPeace(world: WorldState, a: string, b: string): boolean {
  if (!livingPair(world, a, b)) return false
  if (getRelation(world, a, b) > WAR_AT) return false
  return canAfford(world, 'faith', PEACE_COST)
}

export function brokerPeace(world: WorldState, a: string, b: string): boolean {
  if (!canBrokerPeace(world, a, b)) return false
  const pair = livingPair(world, a, b)
  if (!pair || !spendDevotion(world, 'faith', PEACE_COST)) return false
  adjustRelation(world, a, b, PEACE_VALUE - getRelation(world, a, b))
  // The war clock and parties key off the relation; drop the clock now so the
  // pair is out of the war loop on the same tick (parties disband in updateWar).
  world.scratchpad.warTimers?.delete(pairKey(a, b))
  pushJournal(world, {
    type: 'PLAYER_TOOL', textKey: 'diplomacyPeace',
    data: { a: pair.a.name, b: pair.b.name },
  })
  return true
}

/**
 * Every living pair, wars first then the strongest ties, capped for the HUD.
 */
export function diplomacyPairs(world: WorldState): DiplomacyPair[] {
  const living = (world.clans ?? []).filter((clan) => clan.extinctAt === undefined)
  const pairs: DiplomacyPair[] = []
  for (let i = 0; i < living.length; i++) {
    for (let j = i + 1; j < living.length; j++) {
      const value = getRelation(world, living[i].id, living[j].id)
      pairs.push({ a: living[i], b: living[j], value, stance: stance(value) })
    }
  }
  return pairs
    .sort((x, y) => {
      const xWar = x.stance === 'WAR' ? 0 : 1
      const yWar = y.stance === 'WAR' ? 0 : 1
      if (xWar !== yWar) return xWar - yWar
      return Math.abs(y.value) - Math.abs(x.value) || x.a.name.localeCompare(y.a.name)
    })
    .slice(0, PAIR_CAP)
}
