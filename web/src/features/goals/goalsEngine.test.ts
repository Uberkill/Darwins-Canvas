import { describe, expect, it } from 'vitest'
import { goalById } from './goalsConfig'
import { advanceGoals, fillActiveGoals, goalProgress } from './goalsEngine'
import type { GoalSnapshot } from './goalsEngine'

function snapshot(over: Partial<GoalSnapshot> = {}): GoalSnapshot {
  return {
    creatureCount: 0, releases: 0, births: 0, foodEaten: 0, kills: 0, species: 0, maxGeneration: 1,
    ...over,
  }
}

describe('goalProgress', () => {
  const baseline = snapshot({ creatureCount: 5, releases: 5, foodEaten: 10, births: 8, kills: 2, species: 4, maxGeneration: 3 })

  it('measures delta metrics against the baseline', () => {
    expect(goalProgress(goalById('starter-release')!, snapshot({ releases: 7 }), baseline)).toBe(2)
    expect(goalProgress(goalById('starter-feed')!, snapshot({ foodEaten: 14 }), baseline)).toBe(4)
    expect(goalProgress(goalById('starter-birth')!, snapshot({ births: 10 }), baseline)).toBe(2)
    expect(goalProgress(goalById('first-hunt')!, snapshot({ kills: 3 }), baseline)).toBe(1)
  })

  it('never goes negative when the world shrinks', () => {
    expect(goalProgress(goalById('starter-release')!, snapshot({ releases: 1 }), baseline)).toBe(0)
    expect(goalProgress(goalById('starter-feed')!, snapshot({ foodEaten: 0 }), baseline)).toBe(0)
  })

  it('reads absolute metrics from the snapshot', () => {
    const current = snapshot({ creatureCount: 12, species: 6, maxGeneration: 4 })
    expect(goalProgress(goalById('grow-ten')!, current, baseline)).toBe(12)
    expect(goalProgress(goalById('discover-three')!, current, baseline)).toBe(6)
    expect(goalProgress(goalById('generation-three')!, current, baseline)).toBe(4)
  })
})

describe('fillActiveGoals', () => {
  it('fills the card in declaration order, skipping completed goals', () => {
    expect(fillActiveGoals([], [])).toEqual(['starter-release', 'starter-feed', 'starter-birth'])
    expect(fillActiveGoals([], ['starter-release'])).toEqual(['starter-feed', 'starter-birth', 'first-hunt'])
  })

  it('keeps existing goals and stops at the active count', () => {
    expect(fillActiveGoals(['first-hunt'], [])).toEqual(['first-hunt', 'starter-release', 'starter-feed'])
    expect(fillActiveGoals(['a', 'b', 'c'], [])).toHaveLength(3)
  })

  it('returns nothing when every goal is complete', () => {
    const all = ['starter-release', 'starter-feed', 'starter-birth', 'first-hunt', 'feed-five',
      'discover-three', 'grow-ten', 'birth-three', 'generation-three']
    expect(fillActiveGoals([], all)).toEqual([])
  })
})

describe('advanceGoals', () => {
  const empty = { activeIds: ['starter-release', 'starter-feed', 'starter-birth'], completedIds: [], progress: {} }

  it('accumulates progress without completing anything', () => {
    const goals = { activeIds: ['feed-five'], completedIds: [], progress: {} }
    const result = advanceGoals(goals, snapshot({ foodEaten: 3 }), snapshot())
    expect(result.completedNow).toEqual([])
    expect(result.progress['feed-five']).toBe(3)
    expect(result.activeIds).toEqual(['feed-five'])
  })

  it('floors fractional progress', () => {
    const goals = { activeIds: ['feed-five'], completedIds: [], progress: {} }
    const result = advanceGoals(goals, snapshot({ foodEaten: 2.9 }), snapshot())
    expect(result.progress['feed-five']).toBe(2)
  })

  it('keeps progress when the world falls back', () => {
    const goals = { activeIds: ['grow-ten'], completedIds: [], progress: { 'grow-ten': 8 } }
    const result = advanceGoals(goals, snapshot({ creatureCount: 3 }), snapshot())
    expect(result.progress['grow-ten']).toBe(8)
  })

  it('completes a goal and rotates the next one in', () => {
    const result = advanceGoals(empty, snapshot({ releases: 1 }), snapshot())
    expect(result.completedNow.map((goal) => goal.id)).toEqual(['starter-release'])
    expect(result.completedIds).toContain('starter-release')
    expect(result.activeIds).not.toContain('starter-release')
    expect(result.activeIds).toHaveLength(3)
  })

  it('completes several goals in one snapshot', () => {
    const result = advanceGoals(
      empty,
      snapshot({ releases: 1, foodEaten: 1, births: 1 }),
      snapshot(),
    )
    expect(result.completedNow).toHaveLength(3)
    expect(result.completedIds).toHaveLength(3)
  })
})
