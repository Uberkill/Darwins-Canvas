import type { WorldState } from '../../types'
import type { PerceptionResult } from './perception'
import { perceive } from './perception'
import { applyTargeting } from './targeting'

/**
 * Thoughts.ts - the decision entry point.
 *
 * Composition only: perception (what can be seen) + targeting (memory on top).
 * Behaviour, mood and intent are resolved separately by creatureState.ts.
 */
export function evaluateThoughts(c: Parameters<typeof perceive>[0], world: WorldState, timeOfDay: number): PerceptionResult {
  const perception = perceive(c, world, timeOfDay)
  applyTargeting(c, world, perception)
  return perception
}
