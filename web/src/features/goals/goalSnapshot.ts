import { worldRef } from '../../engine/worldRef'
import type { GoalSnapshot } from './goalsEngine'

/**
 * Reads the live world into the plain numbers the goals engine understands.
 * Species come from the lineage registry (it stores each creature's traits),
 * so discoveries survive reloads without a second bookkeeping store.
 */
export function readGoalSnapshot(): GoalSnapshot {
  const world = worldRef.current
  const lineage = world.lineage ?? []

  const species = new Set<string>()
  let maxGeneration = world.scratchpad.maxGenerationSeen ?? 1
  for (const node of lineage) {
    species.add(`${node.diet}|${node.movement}|${node.size}`)
    if (node.generation > maxGeneration) maxGeneration = node.generation
  }

  let foodEaten = 0
  for (const creature of world.creatures) foodEaten += creature.foodEaten || 0

  let kills = 0
  for (const entry of world.journal ?? []) {
    if (entry.type === 'KILL') kills += 1
  }

  return {
    creatureCount: world.creatures.length,
    foodEaten,
    births: lineage.length,
    kills,
    species: species.size,
    maxGeneration,
  }
}
