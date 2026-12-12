import { create } from 'zustand'
import { useRewardsStore } from '../rewards/useRewardsStore'
import {
  GOALS, GOAL_STORAGE_KEY, STARTER_REWARD, STARTER_REWARD_KEY, goalById,
} from './goalsConfig'
import { advanceGoals, fillActiveGoals } from './goalsEngine'
import type { GoalBaseline, GoalSnapshot } from './goalsEngine'

interface PersistedGoals {
  activeIds: string[]
  completedIds: string[]
  progress: Record<string, number>
}

interface GoalsState {
  activeIds: string[]
  completedIds: string[]
  progress: Record<string, number>
  dismissed: boolean
  update: (snapshot: GoalSnapshot, baseline: GoalBaseline) => void
  dismiss: () => void
}

function validGoalIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  return ids.filter((id): id is string => typeof id === 'string' && !!goalById(id))
}

function loadPersisted(): PersistedGoals {
  try {
    const raw = localStorage.getItem(GOAL_STORAGE_KEY)
    if (!raw) {
      return { activeIds: fillActiveGoals([], []), completedIds: [], progress: {} }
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
    return { activeIds, completedIds, progress }
  } catch {
    return { activeIds: fillActiveGoals([], []), completedIds: [], progress: {} }
  }
}

function persist(state: Pick<GoalsState, 'activeIds' | 'completedIds' | 'progress'>): void {
  try {
    localStorage.setItem(GOAL_STORAGE_KEY, JSON.stringify({
      activeIds: state.activeIds,
      completedIds: state.completedIds,
      progress: state.progress,
    }))
  } catch {
    // Storage blocked: goals still work for this session.
  }
}

const initial = loadPersisted()

export const useGoalsStore = create<GoalsState>((set, get) => ({
  ...initial,
  dismissed: false,

  update: (snapshot, baseline) => {
    const state = get()
    const next = advanceGoals(state, snapshot, baseline)
    if (next.completedNow.length === 0) {
      if (next.progress === state.progress) return
      // Only write when a number actually moved.
      const changed = Object.keys(next.progress).some((id) => next.progress[id] !== state.progress[id])
      if (!changed) return
      set({ progress: next.progress })
      persist(get())
      return
    }

    set({ activeIds: next.activeIds, completedIds: next.completedIds, progress: next.progress })
    persist(get())

    for (const goal of next.completedNow) {
      if (goal.starter) continue
      void useRewardsStore.getState().awardOnce(`goal:${goal.id}`, goal.reward)
    }
    const startersDone = GOALS.filter((goal) => goal.starter).every((goal) => next.completedIds.includes(goal.id))
    if (startersDone) {
      void useRewardsStore.getState().awardOnce(STARTER_REWARD_KEY, STARTER_REWARD)
    }
  },

  dismiss: () => set({ dismissed: true }),
}))
