import type { Creature, CreatureSize, DietType, MovementType } from '../types'
import { clusterKey } from './worldDigest'

/**
 * foodWeb.ts - the ecosystem as a readable menu.
 *
 * One row per species cluster (diet x movement x size) with live counts and
 * the diet-level links the simulation actually implements: carnivores hunt
 * herbivores and omnivores (and each other when starving), omnivores join in
 * only when desperate, and plants feed everyone to some degree.
 */
export interface FoodWebRow {
  key: string
  diet: DietType
  movement: MovementType
  size: CreatureSize
  count: number
  eats: string[]
  eatenBy: string[]
}

export const DIET_LABELS: Record<DietType, string> = {
  HERBIVORE: 'Herbivore',
  OMNIVORE: 'Omnivore',
  CARNIVORE: 'Carnivore',
}

export function dietEats(diet: DietType): string[] {
  if (diet === 'HERBIVORE') return ['Plants']
  if (diet === 'OMNIVORE') return ['Plants', 'Meat', 'Prey when starving']
  return ['Meat', 'Herbivores', 'Omnivores', 'Carnivores when starving']
}

export function dietEatenBy(diet: DietType): string[] {
  if (diet === 'CARNIVORE') return ['Carnivores when starving']
  if (diet === 'OMNIVORE') return ['Carnivores', 'Omnivores when starving']
  return ['Carnivores', 'Omnivores when starving']
}

export function buildFoodWeb(creatures: Creature[]): FoodWebRow[] {
  const rows = new Map<string, FoodWebRow>()
  for (const creature of creatures) {
    const key = clusterKey(creature)
    const existing = rows.get(key)
    if (existing) {
      existing.count += 1
      continue
    }
    rows.set(key, {
      key,
      diet: creature.diet,
      movement: creature.movement,
      size: creature.size,
      count: 1,
      eats: dietEats(creature.diet),
      eatenBy: dietEatenBy(creature.diet),
    })
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
}
