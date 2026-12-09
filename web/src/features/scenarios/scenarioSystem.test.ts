import { describe, it, expect } from 'vitest'
import { evaluateScenario } from './scenarioSystem'
import type { Scenario, ScenarioContext } from './scenarioTypes'
import { digestWorld } from '../../utils/worldDigest'
import type { WorldState } from '../../types'

const context = (elapsed: number): ScenarioContext => ({
  world: { creatures: [], scratchpad: {} } as unknown as WorldState,
  digest: digestWorld([]),
  journal: [],
  elapsed,
})

const scenario = (over: Partial<Scenario['rules']> = {}): Scenario => ({
  id: 'test',
  scoreKey: 'test',
  name: 'Test',
  tagline: '',
  icon: 'Sun',
  setup: { mapType: 'pangaea', mapSize: 1, starters: [], immigration: false },
  rules: {
    objective: '',
    win: [{ id: 'win', label: 'win', check: ({ elapsed }) => elapsed >= 10 }],
    fail: [{ id: 'fail', label: 'fail', check: ({ elapsed }) => elapsed >= 20 }],
    score: () => 0,
    ...over,
  },
})

describe('scenarioSystem', () => {
  it('reports running until a condition fires', () => {
    expect(evaluateScenario(scenario(), context(5))).toBe('running')
    expect(evaluateScenario(scenario(), context(10))).toBe('won')
  })

  it('lets failure win ties', () => {
    const ties = scenario({
      win: [{ id: 'win', label: 'win', check: () => true }],
      fail: [{ id: 'fail', label: 'fail', check: () => true }],
    })
    expect(evaluateScenario(ties, context(0))).toBe('lost')
  })

  it('requires every win condition', () => {
    const twoWins = scenario({
      fail: [],
      win: [
        { id: 'a', label: 'a', check: () => true },
        { id: 'b', label: 'b', check: ({ elapsed }) => elapsed >= 30 },
      ],
    })
    expect(evaluateScenario(twoWins, context(10))).toBe('running')
    expect(evaluateScenario(twoWins, context(30))).toBe('won')
  })
})
