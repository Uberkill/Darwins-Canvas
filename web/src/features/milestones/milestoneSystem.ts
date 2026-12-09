import type { WorldState } from '../../types'
import { digestWorld } from '../../utils/worldDigest'
import type { Milestone, MilestoneContext } from './milestoneDefinitions'

export function buildMilestoneContext(world: WorldState): MilestoneContext {
  return {
    digest: digestWorld(world.creatures),
    journal: world.journal ?? [],
    world,
  }
}

/** Milestones whose condition holds and that were not unlocked before. */
export function evaluateMilestones(
  definitions: Milestone[],
  context: MilestoneContext,
  unlocked: ReadonlySet<string>,
): Milestone[] {
  return definitions.filter((milestone) => !unlocked.has(milestone.id) && milestone.check(context))
}
