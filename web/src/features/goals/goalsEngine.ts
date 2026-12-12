import { ACTIVE_GOAL_COUNT, GOALS, goalById } from './goalsConfig'
import type { GoalDefinition } from './goalsConfig'

/**
 * goalsEngine.ts - pure goal progress and rotation.
 *
 * Snapshot and baseline share a shape: progress for delta metrics is the
 * difference between them, while absolute metrics (population, generation,
 * discoveries) read the snapshot directly. Keeping this pure makes the whole
 * rotation testable without a running world.
 */
export interface GoalSnapshot {
  creatureCount: number
  /** Lineage entries at generation 1: starter cast, releases and immigrants. */
  releases: number
  /** Lineage entries above generation 1: actual births. */
  births: number
  foodEaten: number
  kills: number
  species: number
  maxGeneration: number
}

export type GoalBaseline = GoalSnapshot

export function goalProgress(goal: GoalDefinition, snapshot: GoalSnapshot, baseline: GoalBaseline): number {
  switch (goal.metric) {
    case 'release':
      return Math.max(0, snapshot.releases - baseline.releases)
    case 'feed':
      return Math.max(0, snapshot.foodEaten - baseline.foodEaten)
    case 'birth':
      return Math.max(0, snapshot.births - baseline.births)
    case 'kill':
      return Math.max(0, snapshot.kills - baseline.kills)
    case 'population':
      return snapshot.creatureCount
    case 'discovery':
      return snapshot.species
    case 'generation':
      return snapshot.maxGeneration
  }
}

/** Keeps the requested goals and fills the gaps in declaration order. */
export function fillActiveGoals(active: readonly string[], completed: readonly string[]): string[] {
  const result = [...active]
  for (const goal of GOALS) {
    if (result.length >= ACTIVE_GOAL_COUNT) break
    if (completed.includes(goal.id) || result.includes(goal.id)) continue
    result.push(goal.id)
  }
  return result
}

export interface GoalAdvance {
  progress: Record<string, number>
  activeIds: string[]
  completedIds: string[]
  completedNow: GoalDefinition[]
}

/**
 * Applies one snapshot. Progress only ever grows (a population that falls
 * back does not un-earn a goal), and completed goals make room for the next.
 */
export function advanceGoals(
  state: { activeIds: string[]; completedIds: string[]; progress: Record<string, number> },
  snapshot: GoalSnapshot,
  baseline: GoalBaseline,
): GoalAdvance {
  const progress = { ...state.progress }
  const completedNow: GoalDefinition[] = []

  for (const id of state.activeIds) {
    const goal = goalById(id)
    if (!goal) continue
    const value = Math.min(goal.target, Math.floor(goalProgress(goal, snapshot, baseline)))
    if (value > (progress[id] ?? 0)) progress[id] = value
    if (progress[id] >= goal.target) completedNow.push(goal)
  }

  if (completedNow.length === 0) {
    return { progress, activeIds: state.activeIds, completedIds: state.completedIds, completedNow }
  }

  const completedIds = [...state.completedIds, ...completedNow.map((goal) => goal.id)]
  const remaining = state.activeIds.filter((id) => !completedIds.includes(id))
  return {
    progress,
    activeIds: fillActiveGoals(remaining, completedIds),
    completedIds,
    completedNow,
  }
}
