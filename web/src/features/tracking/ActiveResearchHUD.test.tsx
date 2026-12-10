import { render, screen, act, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { ActiveResearchHUD } from './ActiveResearchHUD'
import { useTrackingStore } from './useTrackingStore'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld, createMockCreature } from '../../test/factories'
import { stubRaf } from '../../test/raf'

describe('ActiveResearchHUD', () => {
  let raf: ReturnType<typeof stubRaf>

  beforeEach(() => {
    raf = stubRaf()
    useTrackingStore.setState({ trackedIds: new Set(), unreadReports: 0 })
    worldRef.current = createMockWorld()
    localStorage.clear()
  })

  afterEach(() => {
    act(() => raf.next()?.(0))
  })

  it('shows the tracked count and a slot per tracked creature', () => {
    useTrackingStore.setState({ trackedIds: new Set(['c1']) })
    render(<ActiveResearchHUD />)

    expect(screen.getByText('Active Research (1/3)')).toBeInTheDocument()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('fills the slot name and health from the live world without re-rendering', () => {
    const creature = createMockCreature({ id: 'c1', name: 'Speedy', health: 50 })
    creature.maxHealth = 100
    worldRef.current.creatures = [creature]
    useTrackingStore.setState({ trackedIds: new Set(['c1']) })

    const { container } = render(<ActiveResearchHUD />)
    act(() => raf.next()?.(0))

    expect(container.querySelector('.slot-name')?.textContent).toBe('Speedy')
    expect((container.querySelector('.slot-health-fill') as HTMLElement).style.width).toBe('50%')
    // Written straight to the DOM, so React never re-rendered for it.
    expect(container.querySelector('.slot-name')?.textContent).not.toBe('Loading...')
  })

  it('evicts a tracked creature that no longer exists', () => {
    useTrackingStore.setState({ trackedIds: new Set(['ghost']) })
    render(<ActiveResearchHUD />)

    act(() => raf.next()?.(0))

    expect(useTrackingStore.getState().trackedIds.size).toBe(0)
  })

  it('untracks from the slot button', () => {
    useTrackingStore.setState({ trackedIds: new Set(['c1']) })
    render(<ActiveResearchHUD />)

    fireEvent.click(screen.getByRole('button', { name: 'Untrack Creature' }))

    expect(useTrackingStore.getState().trackedIds.size).toBe(0)
  })
})
