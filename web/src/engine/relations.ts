import type { ClanRelation, WorldState } from '../types'
import { pushJournal } from './journal'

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
 * Once per second: prune dead pairs, let old grudges fade, and let crowded
 * settlements rub each other the wrong way.
 */
export function tickRelations(world: WorldState): void {
  pruneRelations(world)

  for (const relation of world.relations ?? []) {
    const sign = Math.sign(relation.value)
    relation.value -= sign * Math.min(Math.abs(relation.value), RELATION_DECAY)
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
      if (dx * dx + dy * dy <= FRICTION_RADIUS * FRICTION_RADIUS) {
        adjustRelation(world, a.clanId, b.clanId, RELATION_FRICTION)
      }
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
