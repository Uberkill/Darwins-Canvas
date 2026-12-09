import { describe, it, expect } from 'vitest'
import { SCENARIOS, getDailyScenario, getDateKey } from './scenarioDefinitions'
import { digestWorld } from '../../utils/worldDigest'
import type { ScenarioContext } from './scenarioTypes'
import type { WorldState } from '../../types'

const context = (over: Partial<ScenarioContext> = {}): ScenarioContext => ({
  world: { creatures: [], scratchpad: {} } as unknown as WorldState,
  digest: digestWorld([]),
  journal: [],
  elapsed: 0,
  ...over,
})

describe('scenario definitions', () => {
  it('keys the local calendar day', () => {
    expect(getDateKey(new Date(2026, 11, 9))).toBe('2026-12-09')
    expect(getDateKey(new Date(2026, 0, 1))).toBe('2026-01-01')
  })

  it('builds a deterministic daily scenario per day', () => {
    const date = new Date(2026, 11, 9)
    const a = getDailyScenario(date)
    const b = getDailyScenario(date)
    expect(a.isDaily).toBe(true)
    expect(a.scoreKey).toBe('daily:2026-12-09')
    expect(a.setup.fixedSeed).toBe(b.setup.fixedSeed)
    expect(a.id).toBe(b.id)

    const nextDay = getDailyScenario(new Date(2026, 11, 10))
    expect(nextDay.scoreKey).toBe('daily:2026-12-10')
    expect(nextDay.setup.fixedSeed).not.toBe(a.setup.fixedSeed)
  })

  it('gives every scenario a playable setup and both rule sets', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.setup.starters.length).toBeGreaterThan(0)
      expect(scenario.rules.win.length).toBeGreaterThan(0)
      expect(scenario.rules.fail.length).toBeGreaterThan(0)
      const score = scenario.rules.score(context())
      expect(Number.isFinite(score)).toBe(true)
    }
  })

  it('wins Drought Watch only after the full drought with all diets alive', () => {
    const scenario = SCENARIOS.find((s) => s.id === 'drought-watch')!
    const allAlive = { ...digestWorld([]), herbivores: 1, carnivores: 1, omnivores: 1 }

    const winAt = (elapsed: number, digest = allAlive) =>
      scenario.rules.win.every((condition) => condition.check(context({ elapsed, digest })))

    expect(winAt(239)).toBe(false)
    expect(winAt(240)).toBe(true)
    expect(winAt(240, { ...allAlive, carnivores: 0 })).toBe(false)
  })

  it('fails Apex when its subject is gone', () => {
    const scenario = SCENARIOS.find((s) => s.id === 'apex')!
    const fail = () => scenario.rules.fail.some((condition) => condition.check(context()))
    expect(fail()).toBe(true)

    const world = {
      creatures: [{ id: 'subject', level: 1 }],
      scratchpad: { scenarioSubjectId: 'subject' },
    } as unknown as WorldState
    expect(scenario.rules.fail.some((condition) => condition.check(context({ world })))).toBe(false)
    expect(scenario.rules.win.every((condition) =>
      condition.check(context({ world: { ...world, creatures: [{ id: 'subject', level: 5 }] } as unknown as WorldState })),
    )).toBe(true)
  })
})
