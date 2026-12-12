import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { FirstSteps } from './FirstSteps'
import { worldRef } from '../../engine/worldRef'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { createMockWorld, createMockCreature } from '../../test/factories'

describe('FirstSteps', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    worldRef.current = { ...createMockWorld(), lineage: [] }
    useRewardsStore.setState({ awardOnce: vi.fn() })
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('completes each step from the live world and pays the reward once', () => {
    render(<FirstSteps />)
    expect(screen.getByText('0/3')).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures.push(createMockCreature({ foodEaten: 2 }))
      worldRef.current.lineage!.push({ id: 'l1' } as never)
      vi.advanceTimersByTime(500)
    })

    expect(useRewardsStore.getState().awardOnce).toHaveBeenCalledWith('quest:first-steps', 25)
    expect(screen.queryByLabelText('First steps')).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('darwins-canvas-first-steps')!)).toEqual({
      release: true,
      feed: true,
      birth: true,
    })
  })

  it('keeps completed steps across a reload', () => {
    localStorage.setItem('darwins-canvas-first-steps', JSON.stringify({ release: true }))
    render(<FirstSteps />)
    expect(screen.getByText('1/3')).toBeInTheDocument()
  })

  it('can be dismissed', () => {
    render(<FirstSteps />)

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss first steps' }))

    expect(screen.queryByLabelText('First steps')).not.toBeInTheDocument()
  })
})
