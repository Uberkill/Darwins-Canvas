import { render, screen, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { WorldEventBanner } from './WorldEventBanner'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'

describe('WorldEventBanner', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld({ totalTime: 0 })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const tick = (ms = 250) => act(() => { vi.advanceTimersByTime(ms) })

  it('renders nothing without an event', () => {
    const { container } = render(<WorldEventBanner />)

    expect(container).toBeEmptyDOMElement()
  })

  it('telegraphs a pending event with its countdown', () => {
    (worldRef.current.scratchpad as any).pendingEvent = { type: 'METEOR', applyAt: 10 }
    worldRef.current.totalTime = 5

    render(<WorldEventBanner />)

    expect(screen.getByRole('status')).toHaveTextContent('Meteor Strike incoming in 5s')
  })

  it('shows an active event with the time remaining', () => {
    (worldRef.current.scratchpad as any).activeEvent = { type: 'PLAGUE', endsAt: 30 }
    worldRef.current.totalTime = 20

    render(<WorldEventBanner />)

    expect(screen.getByRole('status')).toHaveTextContent('Plague - 10s')
  })

  it('flashes a just-applied event and clears it after three seconds', () => {
    (worldRef.current.scratchpad as any).lastEventType = 'BLOOM'
    ;(worldRef.current.scratchpad as any).lastEventAt = 10
    worldRef.current.totalTime = 11
    render(<WorldEventBanner />)
    expect(screen.getByText('Bloom!')).toBeInTheDocument()

    act(() => { worldRef.current.totalTime = 14 })
    tick()

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('prefers the pending event over the active one', () => {
    (worldRef.current.scratchpad as any).pendingEvent = { type: 'MIGRATION', applyAt: 9 };
    (worldRef.current.scratchpad as any).activeEvent = { type: 'COLD_SNAP', endsAt: 99 }

    render(<WorldEventBanner />)

    expect(screen.getByRole('status')).toHaveTextContent(/Migration Wave incoming/)
  })

  it('renders an icon per event type', () => {
    for (const type of ['METEOR', 'PLAGUE', 'BLOOM', 'MIGRATION', 'COLD_SNAP'] as const) {
      (worldRef.current.scratchpad as any).activeEvent = { type, endsAt: 100 }
      const { container, unmount } = render(<WorldEventBanner />)
      expect(container.querySelector('.world-event-icon svg')).not.toBeNull()
      unmount()
    }
  })
})
