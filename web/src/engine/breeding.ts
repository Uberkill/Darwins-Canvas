import type { Creature, LineageNode, WorldState } from '../types'
import { inheritedKnowledge } from './culture'
import { sharesRecentAncestor } from './lineage'
import { spawnBaby } from './reproduction'
import { spawnCreature } from './entityManager'

/**
 * breeding.ts - the player's matchmaking: pick two creatures, see the blend,
 * and let the ordinary birth path produce the child.
 *
 * The preview is the average of the parents without mutation; the real baby
 * still rolls its 5% variance in spawnBaby, so the preview is an expectation,
 * not a promise. Breeding costs both parents some hunger and health.
 */
export const LAB_ADULT_AGE = 30
export const LAB_HUNGER_COST = 20
export const LAB_HEALTH_COST = 5

export interface BreedCheck {
  ok: boolean
  reason?: string
}

export function canBreed(
  a: Creature | undefined,
  b: Creature | undefined,
  lineage: LineageNode[] | undefined,
): BreedCheck {
  if (!a || !b) return { ok: false, reason: 'Pick two parents.' }
  if (a.id === b.id) return { ok: false, reason: 'Two different creatures are needed.' }
  if (a.health <= 0 || b.health <= 0) return { ok: false, reason: 'A dead creature cannot breed.' }
  if (a.age < LAB_ADULT_AGE || b.age < LAB_ADULT_AGE) return { ok: false, reason: 'Both parents must be adults.' }
  if (a.diet !== b.diet) return { ok: false, reason: 'Parents must share a diet.' }
  if (sharesRecentAncestor(lineage, a.id, b.id, 2)) return { ok: false, reason: 'Close kin make poor mates.' }
  return { ok: true }
}

export interface OffspringPreview {
  name: string
  diet: Creature['diet']
  movement: Creature['movement']
  size: Creature['size']
  generation: number
  stats: { speed: number; sightRadius: number; maxHealth: number; damage: number }
  knowledge: string[]
  hueShift: number
}

export function previewOffspring(a: Creature, b: Creature): OffspringPreview {
  const average = (x: number, y: number): number => Math.round(((x + y) / 2) * 10) / 10
  return {
    name: `${a.name} x ${b.name}`,
    diet: a.diet,
    movement: a.movement,
    size: a.size,
    generation: a.generation + 1,
    stats: {
      speed: average(a.baseStats.speed, b.baseStats.speed),
      sightRadius: average(a.baseStats.sightRadius, b.baseStats.sightRadius),
      maxHealth: average(a.baseStats.maxHealth, b.baseStats.maxHealth),
      damage: average(a.baseStats.damage, b.baseStats.damage),
    },
    knowledge: inheritedKnowledge(a, b),
    hueShift: Math.round((a.hueShift + b.hueShift) / 2),
  }
}

export function breedCreatures(world: WorldState, aId: string, bId: string): Creature | null {
  const a = world.creatures.find((creature) => creature.id === aId)
  const b = world.creatures.find((creature) => creature.id === bId)
  if (!canBreed(a, b, world.lineage).ok || !a || !b) return null

  const baby = spawnBaby(a, world.worldWidth, world.worldHeight, 0, b)
  spawnCreature(world, baby)

  a.hunger = Math.max(0, a.hunger - LAB_HUNGER_COST)
  b.hunger = Math.max(0, b.hunger - LAB_HUNGER_COST)
  a.health = Math.max(1, a.health - LAB_HEALTH_COST)
  b.health = Math.max(1, b.health - LAB_HEALTH_COST)
  return baby
}
