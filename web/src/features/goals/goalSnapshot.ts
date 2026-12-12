import { worldRef } from '../../engine/worldRef'
import type { GoalSnapshot } from './goalsEngine'

/**
 * Reads the live world into the plain numbers the goals engine understands.
 *
 * Species come from the lineage registry (it stores each creature's traits),
 * and generation separates a real birth from a release. Kills are summed from
 * the 1-hour analytics window rather than the 200-entry journal, so a full
 * journal cannot make the count plateau.
 */
export function readGoalSnapshot(): GoalSnapshot {
  const world = worldRef.current
  const lineage = world.lineage ?? []

  const species = new Set<string>()
  let releases = 0
  let births = 0
  let maxGeneration = world.scratchpad.maxGenerationSeen ?? 1
  for (const node of lineage) {
    species.add(`${node.diet}|${node.movement}|${node.size}`)
    if (node.generation > 1) births += 1
    else releases += 1
    if (node.generation > maxGeneration) maxGeneration = node.generation
  }

  let foodEaten = 0
  for (const creature of world.creatures) foodEaten += creature.foodEaten || 0

  const analytics = world.analytics
  let kills = 0
  for (const point of analytics.history) {
    kills += point.huntedHerb + point.huntedOmni + point.huntedCarn
  }
  const now = analytics.currentSecondAccumulator
  kills += now.huntedHerb + now.huntedOmni + now.huntedCarn

  return {
    creatureCount: world.creatures.length,
    releases,
    births,
    foodEaten,
    kills,
    species: species.size,
    maxGeneration,
  }
}
