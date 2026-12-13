import { describe, it, expect, beforeEach, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { useScenarioStore } from './useScenarioStore'
import { shouldPayDailyReward } from './scenarioDefinitions'
import { useEngineStore } from '../../store/useEngineStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { getCollectionDB, getScenarioBestScores, saveScenarioBestScores, closeCollectionDB } from '../collection/collectionDB'
import type { Scenario } from './scenarioTypes'
import { CAMPAIGNS } from '../campaigns/campaignDefinitions'
import { useCampaignStore } from '../campaigns/useCampaignStore'

const scenario: Scenario = {
  id: 'test-run',
  scoreKey: 'test-run',
  name: 'Test Run',
  tagline: '',
  icon: 'Sun',
  setup: { mapType: 'pangaea', mapSize: 1, starters: [], immigration: false },
  rules: { objective: '', win: [], fail: [], score: () => 0 },
}

async function clearProgress(): Promise<void> {
  const db = await getCollectionDB()
  await new Promise<void>((resolve) => {
    const tx = db.transaction('collection_progress', 'readwrite')
    tx.objectStore('collection_progress').clear()
    tx.oncomplete = () => resolve()
  })
}

async function waitForBest(key: string): Promise<Record<string, number> | undefined> {
  for (let i = 0; i < 20; i++) {
    const best = await getScenarioBestScores()
    if (best[key] !== undefined) return best
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  return undefined
}

describe('useScenarioStore', () => {
  beforeEach(async () => {
    useScenarioStore.setState({ activeScenario: null, status: null, resultScore: null, best: {} })
    useEngineStore.getState().setTimeScale(1)
    await clearProgress()
  })

  it('freezes the world on finish and records a new best only on a win', async () => {
    useScenarioStore.getState().start(scenario)
    useScenarioStore.getState().finish('lost', null)
    expect(useScenarioStore.getState().best['test-run']).toBeUndefined()
    expect(useEngineStore.getState().timeScale).toBe(0)

    useEngineStore.getState().setTimeScale(1)
    useScenarioStore.getState().start(scenario)
    useScenarioStore.getState().finish('won', 120)
    expect(useScenarioStore.getState().best['test-run']).toBe(120)
    expect(await waitForBest('test-run')).toEqual({ 'test-run': 120 })
  })

  it('advances the campaign when a chapter is won', () => {
    const chapter = CAMPAIGNS[0].chapters[0]
    useCampaignStore.setState({ completed: [] })

    useScenarioStore.getState().start(chapter.scenario)
    useScenarioStore.getState().finish('won', 10)

    expect(useCampaignStore.getState().completed).toContain(chapter.id)
  })

  it('daily rewards cannot be farmed by changing the clock', () => {
    expect(shouldPayDailyReward('2026-12-10', null)).toBe(true)
    expect(shouldPayDailyReward('2026-12-10', '2026-12-09')).toBe(true)
    expect(shouldPayDailyReward('2026-12-10', '2026-12-10')).toBe(false)
    expect(shouldPayDailyReward('2026-12-09', '2026-12-10')).toBe(false) // clock moved back
  })

  it('merges a new record with the stored records instead of replacing them', async () => {
    await saveScenarioBestScores({ other: 10 })
    useScenarioStore.setState({ best: {} }) // as if loadBest had failed

    useScenarioStore.getState().start(scenario)
    useScenarioStore.getState().finish('won', 120)

    for (let i = 0; i < 20; i++) {
      if ((await getScenarioBestScores())['test-run'] !== undefined) break
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    const stored = await getScenarioBestScores()
    expect(stored.other).toBe(10)
    expect(stored['test-run']).toBe(120)
  })

  it('keeps the higher score', () => {
    useScenarioStore.setState({ best: { 'test-run': 200 } })
    useScenarioStore.getState().start(scenario)
    useScenarioStore.getState().finish('won', 150)
    expect(useScenarioStore.getState().best['test-run']).toBe(200)
  })

  it('stop clears the run and resumes time', () => {
    useScenarioStore.getState().start(scenario)
    useScenarioStore.getState().finish('won', 10)
    useScenarioStore.getState().stop()
    expect(useScenarioStore.getState().activeScenario).toBeNull()
    expect(useScenarioStore.getState().status).toBeNull()
    expect(useEngineStore.getState().timeScale).toBe(1)
  })

  it('does nothing when finishing without an active scenario', () => {
    useScenarioStore.setState({ activeScenario: null })

    useScenarioStore.getState().finish('won', 10)

    expect(useEngineStore.getState().timeScale).toBe(1)
  })

  it('keeps the previous best when loading fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    useScenarioStore.setState({ best: { keep: 5 } })
    await closeCollectionDB()
    const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => { throw new Error('denied') })
    try {
      await useScenarioStore.getState().loadBest()
      expect(error).toHaveBeenCalledWith('Failed to load scenario records', expect.any(Error))
      expect(useScenarioStore.getState().best).toEqual({ keep: 5 })
    } finally {
      open.mockRestore()
      error.mockRestore()
    }
  })

  it('logs when a new record cannot be persisted', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await closeCollectionDB()
    const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => { throw new Error('denied') })
    try {
      useScenarioStore.getState().start(scenario)
      useScenarioStore.getState().finish('won', 10)
      await vi.waitFor(() =>
        expect(error).toHaveBeenCalledWith('Failed to save scenario records', expect.any(Error)),
      )
    } finally {
      open.mockRestore()
      error.mockRestore()
    }
  })

  it('pays the daily reward once per day', () => {
    localStorage.removeItem('darwins-canvas-daily-reward-date')
    const awardOnce = vi.fn().mockResolvedValue(undefined)
    const original = useRewardsStore.getState().awardOnce
    useRewardsStore.setState({ awardOnce })
    const daily: Scenario = { ...scenario, isDaily: true }
    try {
      useScenarioStore.getState().start(daily)
      useScenarioStore.getState().finish('won', 10)
      expect(awardOnce).toHaveBeenCalledTimes(1)
      expect(awardOnce.mock.calls[0][0]).toMatch(/^scenario:daily:/)

      // The same day pays nothing a second time.
      useScenarioStore.getState().start(daily)
      useScenarioStore.getState().finish('won', 20)
      expect(awardOnce).toHaveBeenCalledTimes(1)
    } finally {
      useRewardsStore.setState({ awardOnce: original })
    }
  })
})
