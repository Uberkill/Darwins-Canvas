import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { useScenarioStore } from './useScenarioStore'
import { shouldPayDailyReward } from './scenarioDefinitions'
import { useEngineStore } from '../../store/useEngineStore'
import { getCollectionDB, getScenarioBestScores } from '../collection/collectionDB'
import type { Scenario } from './scenarioTypes'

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

  it('daily rewards cannot be farmed by changing the clock', () => {
    expect(shouldPayDailyReward('2026-12-10', null)).toBe(true)
    expect(shouldPayDailyReward('2026-12-10', '2026-12-09')).toBe(true)
    expect(shouldPayDailyReward('2026-12-10', '2026-12-10')).toBe(false)
    expect(shouldPayDailyReward('2026-12-09', '2026-12-10')).toBe(false) // clock moved back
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
})
