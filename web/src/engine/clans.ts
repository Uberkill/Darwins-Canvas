import type { Clan, ClanStockpile, ClanTradition, Creature, WorldState } from '../types'
import { pushJournal } from './journal'

/**
 * clans.ts - the cultural layer on top of lineage.
 *
 * A clan is a bounded, persisted record (id, name, colour, foundedAt). Members
 * are not stored: a creature carries `clanId` and membership is counted from
 * the living world, so a clan can never disagree with its creatures. Names and
 * colours are deterministic from the registry index - no PRNG draws, so adding
 * clans cannot perturb a seeded simulation.
 */
export const CLAN_CAP = 60
/** How far a newborn castaway looks for a clan to join. */
export const CLAN_JOIN_RADIUS = 1200
/** A living clan larger than this splits, so no clan can swallow the world. */
export const CLAN_SCHISM_AT = 16
/** The parent keeps this many members; the rest found the daughter clan. */
export const CLAN_SCHISM_TO = 8
/** A daughter starts warm with its parent clan. */
export const CLAN_KINSHIP_WARMTH = 35

export const CLAN_TRADITIONS: ClanTradition[] = ['PEACEFUL', 'WARLIKE', 'TRADER', 'DEVOUT']

export const CLAN_COLORS = [
  '#FF6B9E', '#00D8A1', '#FFC837', '#36C5F0', '#B39DFF',
  '#FF8A65', '#8E5BD0', '#4CA8D1', '#84C270', '#E05555',
]

const NAME_FIRST = [
  'Ember', 'Moss', 'Tide', 'Fern', 'Ash', 'Dawn',
  'Thorn', 'Cloud', 'Amber', 'Reed', 'Stone', 'River',
]
const NAME_SECOND = ['Kin', 'Folk', 'Pack', 'Brood', 'Walkers', 'Hearth', 'Roots', 'Clan']

export function getClan(world: WorldState, id: string | undefined): Clan | undefined {
  if (!id) return undefined
  return world.clans?.find((clan) => clan.id === id)
}

/** The clan's banked materials, created on demand for pre-stockpile saves. */
export function clanStockpile(world: WorldState, clanId: string): ClanStockpile | undefined {
  const clan = getClan(world, clanId)
  if (!clan) return undefined
  clan.stockpile ??= { wood: 0, stone: 0 }
  return clan.stockpile
}

/** Living members per clan in one pass. Empty clans are absent from the map. */
export function memberCounts(world: WorldState): Map<string, number> {
  const counts = new Map<string, number>()
  for (const creature of world.creatures) {
    if (!creature.clanId) continue
    counts.set(creature.clanId, (counts.get(creature.clanId) ?? 0) + 1)
  }
  return counts
}

function nextClanName(world: WorldState, index: number): string {
  const base = `${NAME_FIRST[index % NAME_FIRST.length]} ${NAME_SECOND[Math.floor(index / NAME_FIRST.length) % NAME_SECOND.length]}`
  const taken = new Set((world.clans ?? []).map((clan) => clan.name))
  let name = base
  let suffix = 2
  while (taken.has(name)) name = `${base} ${suffix++}`
  return name
}

export function createClan(world: WorldState): Clan {
  if (!world.clans) world.clans = []
  const index = world.clans.length
  const clan: Clan = {
    id: crypto.randomUUID(),
    name: nextClanName(world, index),
    color: CLAN_COLORS[index % CLAN_COLORS.length],
    foundedAt: world.totalTime ?? 0,
    stockpile: { wood: 0, stone: 0 },
    devotion: 0,
    tradition: CLAN_TRADITIONS[index % CLAN_TRADITIONS.length],
  }
  world.clans.push(clan)
  return clan
}

/**
 * A daughter clan starts friendly with its parent. Written here rather than
 * through relations.ts to keep the dependency one-way (relations imports us).
 */
function warmKinship(world: WorldState, parentId: string, daughterId: string): void {
  if (!world.relations) world.relations = []
  const [a, b] = parentId < daughterId ? [parentId, daughterId] : [daughterId, parentId]
  const existing = world.relations.find((relation) => relation.a === a && relation.b === b)
  if (existing) existing.value = Math.min(100, existing.value + CLAN_KINSHIP_WARMTH)
  else world.relations.push({ a, b, value: CLAN_KINSHIP_WARMTH })
}

/**
 * Gives a creature a clan: keeps a valid inherited one, joins the nearest
 * same-diet clan in range, or founds a new clan. Called by `spawnCreature`, so
 * every path (birth, release, clone, immigration, starter cast) is covered.
 */
export function ensureCreatureClan(world: WorldState, creature: Creature): Clan | undefined {
  const existing = getClan(world, creature.clanId)
  if (existing) return existing

  // Culture over diet: a same-diet clan is preferred, but any clan in range
  // will take the newcomer - clans are neighbourhoods, not species.
  let best: Clan | undefined
  let bestSameDiet: Clan | undefined
  let bestDistSq = CLAN_JOIN_RADIUS * CLAN_JOIN_RADIUS
  let bestSameDietDistSq = CLAN_JOIN_RADIUS * CLAN_JOIN_RADIUS
  for (const other of world.creatures) {
    if (other === creature || !other.clanId) continue
    const clan = getClan(world, other.clanId)
    if (!clan) continue
    const dx = other.x - creature.x
    const dy = other.y - creature.y
    const distSq = dx * dx + dy * dy
    if (distSq < bestDistSq) {
      bestDistSq = distSq
      best = clan
    }
    if (other.diet === creature.diet && distSq < bestSameDietDistSq) {
      bestSameDietDistSq = distSq
      bestSameDiet = clan
    }
  }
  best = bestSameDiet ?? best

  // At the registry cap, join the smallest living clan instead of orphaning
  // anyone by evicting a clan that still has members.
  if (!best && (world.clans?.length ?? 0) >= CLAN_CAP) {
    const counts = memberCounts(world)
    let smallest = Infinity
    for (const clan of world.clans ?? []) {
      if (clan.extinctAt !== undefined) continue
      const count = counts.get(clan.id) ?? 0
      if (count < smallest) {
        smallest = count
        best = clan
      }
    }
    if (!best) world.clans!.shift() // all extinct: drop the oldest record
  }

  const clan = best ?? createClan(world)
  creature.clanId = clan.id
  return clan
}

/** Marks clans with no living members as extinct, once, with a journal line. */
export function tickClans(world: WorldState): void {
  if (!world.clans || world.clans.length === 0) return
  const counts = memberCounts(world)
  for (const clan of world.clans) {
    if (clan.extinctAt !== undefined) continue
    if ((counts.get(clan.id) ?? 0) > 0) continue
    clan.extinctAt = world.totalTime ?? 0
    pushJournal(world, { type: 'EXTINCTION', textKey: 'clanFaded', data: { name: clan.name } })
  }
  schismClans(world)
}

/**
 * Splits oversized clans so diversity renews itself: the members farthest from
 * the clan's heart found a daughter clan that inherits half the knowledge, half
 * the culture and half the stockpile. Deterministic (distance order, stable
 * sort), so it draws no PRNG and cannot perturb a seeded run.
 */
export function schismClans(world: WorldState): void {
  if (!world.clans || world.clans.length === 0) return
  if (world.clans.length >= CLAN_CAP) return
  const counts = memberCounts(world)

  for (const clan of [...world.clans]) {
    if (clan.extinctAt !== undefined) continue
    const count = counts.get(clan.id) ?? 0
    if (count <= CLAN_SCHISM_AT) continue

    const members = world.creatures.filter((creature) => creature.clanId === clan.id)
    let cx = 0
    let cy = 0
    for (const member of members) { cx += member.x; cy += member.y }
    cx /= members.length
    cy /= members.length

    const movers = members
      .map((member) => ({ member, distSq: (member.x - cx) ** 2 + (member.y - cy) ** 2 }))
      .sort((a, b) => b.distSq - a.distSq)
      .slice(0, count - CLAN_SCHISM_TO)
      .map((entry) => entry.member)

    const daughter = createClan(world)
    daughter.discovered = [...(clan.discovered ?? [])].slice(0, Math.ceil((clan.discovered?.length ?? 0) / 2))
    daughter.culture = Math.floor((clan.culture ?? 0) / 2)
    clan.culture = (clan.culture ?? 0) - daughter.culture
    if (clan.stockpile) {
      daughter.stockpile = {
        wood: Math.floor(clan.stockpile.wood / 2),
        stone: Math.floor(clan.stockpile.stone / 2),
      }
      clan.stockpile.wood -= daughter.stockpile.wood
      clan.stockpile.stone -= daughter.stockpile.stone
    }
    for (const mover of movers) mover.clanId = daughter.id
    warmKinship(world, clan.id, daughter.id)
    pushJournal(world, {
      type: 'MILESTONE', textKey: 'clanSchism',
      data: { parent: clan.name, daughter: daughter.name },
    })
  }
}
