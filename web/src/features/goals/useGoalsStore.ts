import { create } from 'zustand'
import { useRewardsStore } from '../rewards/useRewardsStore'
import {
  GOALS, GOAL_STORAGE_KEY, STARTER_REWARD, STARTER_REWARD_KEY, goalById,
} from './goalsConfig'
import { advanceGoals, fillActiveGoals } from './goalsEngine'
import type { GoalBaseline, GoalSnapshot } from './goalsEngine'

interface PendingReward {
  key: string
  points: number
}

interface PersistedGoals {
  activeIds: string[]
  completedIds: string[]
  progress: Record<string, number>
  pendingRewards: PendingReward[]
}

interface GoalsState {
  activeIds: string[]
  completedIds: string[]
  progress: Record<string, number>
  /** Rewards earned but not yet confirmed in the rewards store. */
  pendingRewards: PendingReward[]
  /** Label of the most recently finished goal, for the live region. */
  lastCompleted: string | null
  update: (snapshot: GoalSnapshot, baseline: GoalBaseline) => void
}

function validGoalIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  return ids.filter((id): id is string => typeof id === 'string' && !!goalById(id))
}

function validRewards(value: unknown): PendingReward[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is PendingReward =>
    !!entry && typeof entry === 'object' &&
    typeof (entry as PendingReward).key === 'string' &&
    typeof (entry as PendingReward).points === 'number')
}

function loadPersisted(): PersistedGoals {
  try {
    const raw = localStorage.getItem(GOAL_STORAGE_KEY)
    if (!raw) {
      return { activeIds: fillActiveGoals([], []), completedIds: [], progress: {}, pendingRewards: [] }
    }
    const data = JSON.parse(raw) as Partial<PersistedGoals>
    const completedIds = validGoalIds(data.completedIds)
    const activeIds = fillActiveGoals(
      validGoalIds(data.activeIds).filter((id) => !completedIds.includes(id)),
      completedIds,
    )
    const progress: Record<string, number> = {}
    if (data.progress && typeof data.progress === 'object') {
      for (const [id, value] of Object.entries(data.progress)) {
        if (goalById(id) && typeof value === 'number' && Number.isFinite(value)) {
          progress[id] = Math.max(0, value)
        }
      }
    }
    return { activeIds, completedIds, progress, pendingRewards: validRewards(data.pendingRewards) }
  } catch {
    return { activeIds: fillActiveGoals([], []), completedIds: [], progress: {}, pendingRewards: [] }
  }
}

function persist(state: Pick<GoalsState, 'activeIds' | 'completedIds' | 'progress' | 'pendingRewards'>): void {
  try {
    localStorage.setItem(GOAL_STORAGE_KEY, JSON.stringify({
      activeIds: state.activeIds,
      completedIds: state.completedIds,
      progress: state.progress,
      pendingRewards: state.pendingRewards,
    }))
  } catch {
    // Storage blocked: goals still work for this session.
  }
}

const initial = loadPersisted()

/**
 * Pays queued rewards. Entries are written to localStorage before the payout,
 * so a tab that closes mid-write retries on the next load instead of losing
 * the reward; `awardOnce` keys keep a retry from paying twice.
 */
function flushRewards(): void {
  const pending = useGoalsStore.getState().pendingRewards
  if (pending.length === 0) return
  const rewards = useRewardsStore.getState()
  if (!rewards.loaded) return // retried on the next update once loaded

  const keep = pending.filter((reward) => !rewards.awarded.includes(reward.key))
  if (keep.length !== pending.length) {
    useGoalsStore.setState({ pendingRewards: keep })
    persist(useGoalsStore.getState())
  }
  for (const reward of keep) {
    void rewards.awardOnce(reward.key, reward.points)
  }
}

export const useGoalsStore = create<GoalsState>((set, get) => ({
  activeIds: initial.activeIds,
  completedIds: initial.completedIds,
  progress: initial.progress,
  pendingRewards: initial.pendingRewards,
  lastCompleted: null,

  update: (snapshot, baseline) => {
    flushRewards()

    const state = get()
    const next = advanceGoals(state, snapshot, baseline)
    if (next.completedNow.length === 0) {
      const changed = Object.keys(next.progress).some((id) => next.progress[id] !== state.progress[id])
      if (!changed) return
      set({ progress: next.progress })
      persist(get())
      return
    }

    const queued: PendingReward[] = []
    for (const goal of next.completedNow) {
      if (!goal.starter) queued.push({ key: `goal:${goal.id}`, points: goal.reward })
    }
    const startersDone = GOALS.filter((goal) => goal.starter).every((goal) => next.completedIds.includes(goal.id))
    if (startersDone) queued.push({ key: STARTER_REWARD_KEY, points: STARTER_REWARD })

    set({
      activeIds: next.activeIds,
      completedIds: next.completedIds,
      progress: next.progress,
      pendingRewards: [...state.pendingRewards, ...queued],
      lastCompleted: next.completedNow[next.completedNow.length - 1].label,
    })
    persist(get())
    flushRewards()
  },
}))
