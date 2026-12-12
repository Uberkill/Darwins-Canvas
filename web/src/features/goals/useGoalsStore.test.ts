import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGoalsStore } from './useGoalsStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { fillActiveGoals } from './goalsEngine'
import type { GoalSnapshot } from './goalsEngine'

function snapshot(over: Partial<GoalSnapshot> = {}): GoalSnapshot {
  return { creatureCount: 0, releases: 0, births: 0, foodEaten: 0, kills: 0, species: 0, maxGeneration: 1, ...over }
}

function resetStore(): void {
  useGoalsStore.setState({
    activeIds: fillActiveGoals([], []),
    completedIds: [],
    progress: {},
    pendingRewards: [],
    lastCompleted: null,
  })
}

describe('useGoalsStore', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStore()
    useRewardsStore.setState({ awardOnce: vi.fn(), loaded: true })
  })

  it('tracks progress and persists it', () => {
    useGoalsStore.getState().update(snapshot({ releases: 1 }), snapshot())

    expect(useGoalsStore.getState().progress['starter-release']).toBe(1)
    const persisted = JSON.parse(localStorage.getItem('darwins-canvas-goals')!)
    expect(persisted.progress['starter-release']).toBe(1)
    expect(persisted.completedIds).toContain('starter-release')
  })

  it('pays the First Steps reward once all starter goals complete', () => {
    const update = useGoalsStore.getState().update
    update(snapshot({ releases: 1 }), snapshot())
    update(snapshot({ releases: 1, foodEaten: 1 }), snapshot())
    expect(useRewardsStore.getState().awardOnce).not.toHaveBeenCalled()

    update(snapshot({ releases: 1, foodEaten: 1, births: 1 }), snapshot())

    expect(useRewardsStore.getState().awardOnce).toHaveBeenCalledWith('quest:first-steps', 25)
  })

  it('pays a rotating goal its own reward', () => {
    useGoalsStore.setState({
      activeIds: ['first-hunt', 'feed-five', 'discover-three'],
      completedIds: ['starter-release', 'starter-feed', 'starter-birth'],
    })

    useGoalsStore.getState().update(snapshot({ kills: 2 }), snapshot({ kills: 1 }))

    expect(useRewardsStore.getState().awardOnce).toHaveBeenCalledWith('goal:first-hunt', 10)
  })

  it('does not write when nothing moved', () => {
    useGoalsStore.getState().update(snapshot(), snapshot())
    expect(localStorage.getItem('darwins-canvas-goals')).toBeNull()
  })

  it('retries a queued reward after a failed payout', () => {
    const awardOnce = vi.fn()
    useRewardsStore.setState({ awardOnce, loaded: true, awarded: [] })
    useGoalsStore.setState({ pendingRewards: [{ key: 'goal:first-hunt', points: 10 }] })

    useGoalsStore.getState().update(snapshot(), snapshot())

    expect(awardOnce).toHaveBeenCalledWith('goal:first-hunt', 10)
  })

  it('drops a queued reward once the rewards store has it', () => {
    useRewardsStore.setState({ loaded: true, awarded: ['goal:first-hunt'] })
    useGoalsStore.setState({ pendingRewards: [{ key: 'goal:first-hunt', points: 10 }] })

    useGoalsStore.getState().update(snapshot(), snapshot())

    expect(useGoalsStore.getState().pendingRewards).toEqual([])
  })

  it('restores completed goals and rotates after a reload', async () => {
    useGoalsStore.getState().update(snapshot({ releases: 1 }), snapshot())
    expect(useGoalsStore.getState().completedIds).toContain('starter-release')
    vi.resetModules()

    const fresh = await import('./useGoalsStore')
    expect(fresh.useGoalsStore.getState().completedIds).toContain('starter-release')
    expect(fresh.useGoalsStore.getState().activeIds).not.toContain('starter-release')
  })

  it('ignores corrupt persisted data', async () => {
    localStorage.setItem('darwins-canvas-goals', '{not json')
    vi.resetModules()

    const fresh = await import('./useGoalsStore')
    expect(fresh.useGoalsStore.getState().completedIds).toEqual([])
    expect(fresh.useGoalsStore.getState().activeIds).toHaveLength(3)
  })
})
