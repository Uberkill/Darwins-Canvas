import { render, screen, act, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChroniclePanel } from './ChroniclePanel'
import { worldRef } from '../../engine/worldRef'
import { createMockCreature, createMockWorld } from '../../test/factories'

describe('ChroniclePanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.journal = []
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('shows an empty state without history', () => {
    render(<ChroniclePanel />)

    expect(screen.getByText(/No history yet/)).toBeInTheDocument()
  })

  it('renders chapters with their events', () => {
    worldRef.current.journal = [
      { t: 1, type: 'MILESTONE', textKey: 'warDeclared', data: { a: 'Ember Kin', b: 'Moss Folk' } },
      { t: 5, type: 'PLAYER_TOOL', textKey: 'bloom' },
    ]

    render(<ChroniclePanel />)

    expect(screen.getByRole('heading', { name: 'The Ember Kin and Moss Folk clans are at war' })).toBeInTheDocument()
    expect(screen.getByText('You bloomed a patch of plants')).toBeInTheDocument()
    expect(screen.getByText('1 chapter in this world')).toBeInTheDocument()
  })

  it('shows clan pages on the clans view', () => {
    worldRef.current.clans = [
      { id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0, devotion: 3 },
    ]
    worldRef.current.creatures = [createMockCreature({ clanId: 'a' })]
    render(<ChroniclePanel />)

    fireEvent.click(screen.getByRole('tab', { name: 'Clans' }))

    expect(screen.getByText('Ember Kin')).toBeInTheDocument()
    expect(screen.getByText(/Devotion 3/)).toBeInTheDocument()
  })

  it('refreshes once per second', () => {
    render(<ChroniclePanel />)
    expect(screen.getByText(/No history yet/)).toBeInTheDocument()

    act(() => {
      worldRef.current.journal = [{ t: 1, type: 'PLAYER_TOOL', textKey: 'bloom' }]
      vi.advanceTimersByTime(1000)
    })

    // The chapter title repeats its first notable entry, so both may match.
    expect(screen.getAllByText('You bloomed a patch of plants').length).toBeGreaterThan(0)
  })
})
