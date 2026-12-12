/**
 * goalsConfig.ts - the rotating objectives shown in the HUD.
 *
 * The first three goals are the guided first session: they teach the loop
 * (release, eat, birth) and pay the original First Steps reward once all three
 * are complete. Everything after them rotates in as goals finish, so there is
 * always one clear next step without a wall of text.
 */
export type GoalMetric =
  | 'release'
  | 'feed'
  | 'birth'
  | 'kill'
  | 'population'
  | 'discovery'
  | 'generation'

export interface GoalDefinition {
  id: string
  label: string
  metric: GoalMetric
  target: number
  /** RP paid once when the goal completes. Starters share one reward instead. */
  reward: number
  /** Part of the first-session set. */
  starter?: boolean
}

export const ACTIVE_GOAL_COUNT = 3
export const STARTER_REWARD = 25
export const STARTER_REWARD_KEY = 'quest:first-steps'
export const GOAL_STORAGE_KEY = 'darwins-canvas-goals'

export const GOALS: GoalDefinition[] = [
  { id: 'starter-release', label: 'Release a creature', metric: 'release', target: 1, reward: 0, starter: true },
  { id: 'starter-feed', label: 'Watch one eat', metric: 'feed', target: 1, reward: 0, starter: true },
  { id: 'starter-birth', label: 'See a birth', metric: 'birth', target: 1, reward: 0, starter: true },
  { id: 'first-hunt', label: 'Witness a hunt', metric: 'kill', target: 1, reward: 10 },
  { id: 'feed-five', label: 'Feed 5 creatures', metric: 'feed', target: 5, reward: 10 },
  { id: 'discover-three', label: 'Discover 3 species', metric: 'discovery', target: 3, reward: 15 },
  { id: 'grow-ten', label: 'Grow to 10 creatures', metric: 'population', target: 10, reward: 15 },
  { id: 'birth-three', label: 'Welcome 3 newborns', metric: 'birth', target: 3, reward: 15 },
  { id: 'generation-three', label: 'Reach generation 3', metric: 'generation', target: 3, reward: 20 },
]

export function goalById(id: string): GoalDefinition | undefined {
  return GOALS.find((goal) => goal.id === id)
}
