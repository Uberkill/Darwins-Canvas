import type { ClanRelation, ClanStockpile, WorldState } from '../types'
import { pushJournal } from './journal'
import { clanStockpile } from './clans'
import { shareKnowledge } from './culture'

/**
 * relations.ts - the diplomacy layer between clans.
 *
 * One record per unordered pair (`a < b` ids), value -100..100. Relations are
 * lowered by raids and kills, raised by cross-clan mating, pushed down by
 * border friction and drift back to neutral. They are persisted with the
 * world; nothing here draws from the PRNG, so diplomacy cannot perturb a
 * seeded run.
 */
export const RELATION_CAP = 200
export const RELATION_MIN = -100
export const RELATION_MAX = 100

export const RELATION_MATING = 8
export const RELATION_KILL = -12
export const RELATION_RAID = -1
export const RELATION_FRICTION = -0.05
export const RELATION_DECAY = 0.03
export const FRICTION_RADIUS = 450

export const ALLY_AT = 50
export const WAR_AT = -50

/** Friendly settlements this close swap stock every interval. */
export const TRADE_RADIUS = 900
export const TRADE_INTERVAL = 10
export const TRADE_SURPLUS = 2
export const TRADE_MIN_VALUE = 10

export type Stance = 'WAR' | 'WARY' | 'NEUTRAL' | 'FRIENDLY' | 'ALLY'

export function stance(value: number): Stance {
  if (value <= WAR_AT) return 'WAR'
  if (value < -10) return 'WARY'
  if (value >= ALLY_AT) return 'ALLY'
  if (value > 10) return 'FRIENDLY'
  return 'NEUTRAL'
}

function ordered(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a]
}

/** Stable key for a clan pair, shared by relations, war and trade clocks. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

export function getRelation(world: WorldState, a: string, b: string): number {
  if (a === b) return RELATION_MAX
  const [x, y] = ordered(a, b)
  return world.relations?.find((relation) => relation.a === x && relation.b === y)?.value ?? 0
}

export function adjustRelation(world: WorldState, a: string, b: string, delta: number): number {
  if (!a || !b || a === b) return 0
  if (!world.relations) world.relations = []
  const [x, y] = ordered(a, b)
  let relation = world.relations.find((entry) => entry.a === x && entry.b === y)
  if (!relation) {
    relation = { a: x, b: y, value: 0 }
    world.relations.push(relation)
  }
  const before = relation.value
  relation.value = Math.max(RELATION_MIN, Math.min(RELATION_MAX, relation.value + delta))
  if (before > WAR_AT && relation.value <= WAR_AT) {
    const nameOf = (id: string) => world.clans?.find((clan) => clan.id === id)?.name ?? 'A clan'
    pushJournal(world, { type: 'MILESTONE', textKey: 'warDeclared', data: { a: nameOf(x), b: nameOf(y) } })
  }
  if (world.relations.length > RELATION_CAP) pruneRelations(world)
  return relation.value
}

export function areAtWar(world: WorldState, a: string | undefined, b: string | undefined): boolean {
  return !!a && !!b && getRelation(world, a, b) <= WAR_AT
}

/** Keeps only pairs of living clans with a non-zero value, strongest first. */
export function pruneRelations(world: WorldState): void {
  const relations = world.relations
  if (!relations) return
  const living = new Set((world.clans ?? [])
    .filter((clan) => clan.extinctAt === undefined)
    .map((clan) => clan.id))
  const kept = relations
    .filter((relation) => living.has(relation.a) && living.has(relation.b) && relation.value !== 0)
    .sort((x, y) => Math.abs(y.value) - Math.abs(x.value))
    .slice(0, RELATION_CAP)
  world.relations = kept
}

/**
 * Once per second: prune dead pairs, let grudges fade (friendships hold),
 * apply each clan's tradition, and let crowded settlements rub each other the
 * wrong way.
 */
export function tickRelations(world: WorldState): void {
  pruneRelations(world)

  const traditionOf = (clanId: string) => world.clans?.find((clan) => clan.id === clanId)?.tradition

  for (const relation of world.relations ?? []) {
    const sign = Math.sign(relation.value)
    const traditions = [traditionOf(relation.a), traditionOf(relation.b)]
    // Peaceable clans let go of grudges faster and keep friendships; a
    // friendship otherwise holds while a grudge fades.
    let decay = RELATION_DECAY
    if (sign < 0 && traditions.includes('PEACEFUL')) decay *= 2
    if (sign > 0) decay *= traditions.includes('PEACEFUL') ? 0.25 : 0.5
    relation.value -= sign * Math.min(Math.abs(relation.value), decay)
  }

  const nests = (world.structures ?? []).filter((structure) =>
    structure.type === 'NEST' && structure.progress >= 1)
  for (let i = 0; i < nests.length; i++) {
    for (let j = i + 1; j < nests.length; j++) {
      const a = nests[i]
      const b = nests[j]
      if (a.clanId === b.clanId) continue
      const dx = a.x - b.x
      const dy = a.y - b.y
      const distSq = dx * dx + dy * dy
      const value = getRelation(world, a.clanId, b.clanId)
      const warlike = traditionOf(a.clanId) === 'WARLIKE' || traditionOf(b.clanId) === 'WARLIKE'

      // Allies are past border friction; everyone else wears down nearby -
      // twice as fast when a war-like clan is involved.
      if (distSq <= FRICTION_RADIUS * FRICTION_RADIUS && value < ALLY_AT) {
        adjustRelation(world, a.clanId, b.clanId, RELATION_FRICTION * (warlike ? 2 : 1))
      }

      // Traders open the exchange before a friendship exists.
      const tradeMin = traditionOf(a.clanId) === 'TRADER' || traditionOf(b.clanId) === 'TRADER'
        ? 0
        : TRADE_MIN_VALUE
      if (distSq > TRADE_RADIUS * TRADE_RADIUS || value < tradeMin) continue
      const timers = world.scratchpad.tradeTimers ?? (world.scratchpad.tradeTimers = new Map())
      const key = pairKey(a.clanId, b.clanId)
      const elapsed = (timers.get(key) ?? 0) + 1
      if (elapsed < TRADE_INTERVAL) {
        timers.set(key, elapsed)
        continue
      }
      timers.set(key, 0)
      const stockA = clanStockpile(world, a.clanId)
      const stockB = clanStockpile(world, b.clanId)
      if (stockA && stockB) tradeStock(stockA, stockB, value >= ALLY_AT ? 2 : 1)
      // Alliances carry ideas as well as goods.
      if (value >= ALLY_AT) {
        shareKnowledge(world, a.clanId, b.clanId)
        shareKnowledge(world, b.clanId, a.clanId)
      }
    }
  }
}

/** Moves surplus from the richer store to the poorer one, one resource at a time. */
function tradeStock(a: ClanStockpile, b: ClanStockpile, amount: number): void {
  for (const key of ['wood', 'stone'] as const) {
    if (a[key] - b[key] >= TRADE_SURPLUS) {
      a[key] -= amount
      b[key] += amount
    } else if (b[key] - a[key] >= TRADE_SURPLUS) {
      b[key] -= amount
      a[key] += amount
    }
  }
}

/** The strongest ties (friends or enemies) for one clan, for the HUD. */
export function relationsOf(world: WorldState, clanId: string): ClanRelation[] {
  return (world.relations ?? [])
    .filter((relation) => relation.a === clanId || relation.b === clanId)
    .sort((x, y) => Math.abs(y.value) - Math.abs(x.value))
}

export function otherClanId(relation: ClanRelation, clanId: string): string {
  return relation.a === clanId ? relation.b : relation.a
}
