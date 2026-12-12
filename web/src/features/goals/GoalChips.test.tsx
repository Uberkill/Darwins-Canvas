import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GoalChips } from './GoalChips'
import { useGoalsStore } from './useGoalsStore'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { fillActiveGoals } from './goalsEngine'
import { worldRef } from '../../engine/worldRef'
import { createMockCreature, createMockWorld } from '../../test/factories'

describe('GoalChips', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    worldRef.current = { ...createMockWorld(), lineage: [] }
    useGoalsStore.setState({
      activeIds: fillActiveGoals([], []),
      completedIds: [],
      progress: {},
      pendingRewards: [],
      lastCompleted: null,
    })
    useRewardsStore.setState({ awardOnce: vi.fn(), loaded: true })
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('shows the first-session goals and advances from the live world', () => {
    render(<GoalChips />)

    expect(screen.getByText('Release a creature')).toBeInTheDocument()
    expect(screen.getByText('Watch one eat')).toBeInTheDocument()
    expect(screen.getByText('See a birth')).toBeInTheDocument()
    expect(screen.getByText('0/9')).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures.push(createMockCreature({ foodEaten: 2 }))
      const node = {
        name: 'Node', parentId: null, diet: 'HERBIVORE' as const,
        movement: 'CRAWLER' as const, size: 'MEDIUM' as const, hueShift: 0, bornAt: 0,
      }
      worldRef.current.lineage!.push({ ...node, id: 'l1', generation: 1 })
      worldRef.current.lineage!.push({ ...node, id: 'l2', generation: 2 })
      worldRef.current.analytics.currentSecondAccumulator.huntedHerb += 1
      vi.advanceTimersByTime(500)
    })

    expect(useRewardsStore.getState().awardOnce).toHaveBeenCalledWith('quest:first-steps', 25)
    expect(screen.getByText('3/9')).toBeInTheDocument()
    // The completed set rotates out and the next goals rotate in.
    expect(screen.queryByText('Release a creature')).not.toBeInTheDocument()
    expect(screen.getByText('Witness a hunt')).toBeInTheDocument()
  })

  it('keeps a goal visible with its progress until it completes', () => {
    render(<GoalChips />)

    act(() => {
      vi.advanceTimersByTime(500)
    })

    expect(screen.getByText('Release a creature')).toBeInTheDocument()
    expect(screen.getAllByText('0/1')).toHaveLength(3)
  })

  it('can be dismissed', () => {
    render(<GoalChips />)

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss goals' }))

    expect(screen.queryByLabelText('Goals')).not.toBeInTheDocument()
  })
})
