import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import 'fake-indexeddb/auto'
import { useScenarioRunner } from './useScenarioRunner'
import { useScenarioStore } from './useScenarioStore'
import { evaluateScenario } from './scenarioSystem'
import type { Scenario } from './scenarioTypes'

vi.mock('./scenarioSystem', () => ({ evaluateScenario: vi.fn() }))

const scenario: Scenario = {
  id: 'test',
  scoreKey: 'test',
  name: 'Test Expedition',
  tagline: '',
  icon: 'Sun',
  setup: { mapType: 'pangaea', mapSize: 1, starters: [], immigration: false },
  rules: { objective: '', win: [], fail: [], score: () => 42 },
}

describe('useScenarioRunner', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useScenarioStore.setState({ activeScenario: null, status: null, resultScore: null, best: {} })
    vi.mocked(evaluateScenario).mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does nothing while not playing', () => {
    renderHook(() => useScenarioRunner(false))

    vi.advanceTimersByTime(5000)

    expect(evaluateScenario).not.toHaveBeenCalled()
  })

  it('evaluates a running scenario every second', async () => {
    useScenarioStore.getState().start(scenario)
    vi.mocked(evaluateScenario).mockReturnValue('running')
    renderHook(() => useScenarioRunner(true))

    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })

    expect(evaluateScenario).toHaveBeenCalledTimes(2)
  })

  it('finishes the scenario with its score when won', async () => {
    useScenarioStore.getState().start(scenario)
    vi.mocked(evaluateScenario).mockReturnValue('won')
    const finish = vi.spyOn(useScenarioStore.getState(), 'finish').mockImplementation(() => {})
    renderHook(() => useScenarioRunner(true))

    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })

    expect(finish).toHaveBeenCalledWith('won', 42)
  })

  it('finishes without a score when lost', async () => {
    useScenarioStore.getState().start(scenario)
    vi.mocked(evaluateScenario).mockReturnValue('lost')
    const finish = vi.spyOn(useScenarioStore.getState(), 'finish').mockImplementation(() => {})
    renderHook(() => useScenarioRunner(true))

    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })

    expect(finish).toHaveBeenCalledWith('lost', null)
  })

  it('stops evaluating once the scenario is no longer running', async () => {
    useScenarioStore.setState({ activeScenario: scenario, status: 'won' })
    renderHook(() => useScenarioRunner(true))

    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })

    expect(evaluateScenario).not.toHaveBeenCalled()
  })

  it('clears the interval on unmount', async () => {
    useScenarioStore.getState().start(scenario)
    vi.mocked(evaluateScenario).mockReturnValue('running')
    const { unmount } = renderHook(() => useScenarioRunner(true))

    unmount()
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })

    expect(evaluateScenario).not.toHaveBeenCalled()
  })
})
