import { renderHook } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useMilestones } from './useMilestones'
import { useMilestoneStore } from './useMilestoneStore'
import { evaluateMilestones } from './milestoneSystem'
import type { Milestone } from './milestoneDefinitions'

vi.mock('./milestoneSystem', () => ({
  buildMilestoneContext: vi.fn(() => ({})),
  evaluateMilestones: vi.fn(() => []),
}))

describe('useMilestones', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    useMilestoneStore.setState({
      unlocked: new Set(),
      loaded: true,
      load: vi.fn().mockResolvedValue(undefined),
      unlock: vi.fn(),
    })
    vi.mocked(evaluateMilestones).mockReturnValue([])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('checks once per second while playing', () => {
    renderHook(() => useMilestones(true))

    vi.advanceTimersByTime(3000)

    expect(evaluateMilestones).toHaveBeenCalledTimes(3)
  })

  it('does nothing when not playing', () => {
    renderHook(() => useMilestones(false))

    vi.advanceTimersByTime(3000)

    expect(evaluateMilestones).not.toHaveBeenCalled()
  })

  it('waits for the unlocked list to load', () => {
    useMilestoneStore.setState({ loaded: false })
    renderHook(() => useMilestones(true))

    vi.advanceTimersByTime(1000)

    // Unlocking on top of an unread record would wipe the trophy shelf.
    expect(evaluateMilestones).not.toHaveBeenCalled()
  })

  it('unlocks the milestones it finds', () => {
    const unlock = vi.fn()
    useMilestoneStore.setState({ unlock })
    const found = [{ id: 'm1' } as Milestone]
    vi.mocked(evaluateMilestones).mockReturnValue(found)

    renderHook(() => useMilestones(true))
    vi.advanceTimersByTime(1000)

    expect(unlock).toHaveBeenCalledWith(found)
  })

  it('stops checking after unmount', () => {
    const { unmount } = renderHook(() => useMilestones(true))
    unmount()

    vi.advanceTimersByTime(3000)

    expect(evaluateMilestones).not.toHaveBeenCalled()
  })
})
