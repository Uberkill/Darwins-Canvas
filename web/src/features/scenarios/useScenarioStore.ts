import { create } from 'zustand'
import type { Scenario, ScenarioStatus } from './scenarioTypes'
import { getScenarioBestScores, saveScenarioBestScores } from '../collection/collectionDB'
import { useEngineStore } from '../../store/useEngineStore'
import { worldRef } from '../../engine/worldRef'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { SCENARIO_WIN_REWARD } from '../rewards/rewardsConfig'
import { getDateKey, shouldPayDailyReward } from './scenarioDefinitions'
import { useCampaignStore } from '../campaigns/useCampaignStore'

/** High-water mark of the last daily reward, so clock changes cannot farm RP. */
const DAILY_REWARD_DATE_KEY = 'darwins-canvas-daily-reward-date'

async function saveBestMerged(key: string, score: number): Promise<void> {
  try {
    const stored = await getScenarioBestScores()
    const merged = { ...stored, [key]: Math.max(stored[key] ?? 0, score) }
    await saveScenarioBestScores(merged)
    useScenarioStore.setState({ best: merged })
  } catch (err) {
    console.error('Failed to save scenario records', err)
  }
}

interface ScenarioState {
  activeScenario: Scenario | null
  status: ScenarioStatus | null
  resultScore: number | null
  best: Record<string, number>
  loadBest: () => Promise<void>
  start: (scenario: Scenario) => void
  finish: (status: 'won' | 'lost', score: number | null) => void
  stop: () => void
}

export const useScenarioStore = create<ScenarioState>((set, get) => ({
  activeScenario: null,
  status: null,
  resultScore: null,
  best: {},

  loadBest: async () => {
    try {
      set({ best: await getScenarioBestScores() })
    } catch (err) {
      console.error('Failed to load scenario records', err)
    }
  },

  start: (scenario) => set({ activeScenario: scenario, status: 'running', resultScore: null }),

  finish: (status, score) => {
    const { activeScenario, best } = get()
    if (!activeScenario) return

    const nextBest = { ...best }
    const key = activeScenario.scoreKey
    const isRecord = status === 'won' && score !== null && score > (nextBest[key] ?? 0)
    if (isRecord) nextBest[key] = score as number

    set({ status, resultScore: score, best: nextBest })
    if (isRecord) {
      // Read-merge-write: a failed loadBest leaves `best` empty, and saving
      // the in-memory map alone would erase every other scenario record.
      void saveBestMerged(key, score as number)
    }
    if (status === 'won') {
      // A campaign chapter is a scenario with a campaign id: winning it
      // advances the story. Replays are harmless, completion is a set.
      useCampaignStore.getState().complete(activeScenario.id)
      if (activeScenario.isDaily) {
        const today = getDateKey()
        const lastAwarded = localStorage.getItem(DAILY_REWARD_DATE_KEY)
        if (shouldPayDailyReward(today, lastAwarded)) {
          localStorage.setItem(DAILY_REWARD_DATE_KEY, today)
          void useRewardsStore.getState().awardOnce(`scenario:daily:${today}`, SCENARIO_WIN_REWARD)
        }
      } else {
        void useRewardsStore.getState().awardOnce(`scenario:${key}`, SCENARIO_WIN_REWARD)
      }
    }

    // Freeze the world under the result modal; "Keep Watching" resumes it.
    useEngineStore.getState().setTimeScale(0)
  },

  stop: () => {
    set({ activeScenario: null, status: null, resultScore: null })
    // The world continues as a sandbox: restore normal immigration and speed.
    worldRef.current.scratchpad.immigrationDisabled = false
    useEngineStore.getState().setTimeScale(1)
  },
}))
