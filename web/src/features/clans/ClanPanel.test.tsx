import { render, screen, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClanPanel } from './ClanPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockCreature, createMockWorld } from '../../test/factories'

describe('ClanPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.clans = []
    worldRef.current.creatures = []
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('shows an empty state', () => {
    render(<ClanPanel />)
    expect(screen.getByText(/No clans yet/)).toBeInTheDocument()
    expect(screen.getByText('0 living clans')).toBeInTheDocument()
  })

  it('lists living clans with members and faded ones separately', () => {
    worldRef.current.clans = [
      { id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 },
      { id: 'b', name: 'Old Folk', color: '#00D8A1', foundedAt: 0, extinctAt: 10 },
    ]
    worldRef.current.creatures = [
      createMockCreature({ clanId: 'a' }),
      createMockCreature({ clanId: 'a' }),
    ]

    render(<ClanPanel />)

    expect(screen.getByText('Ember Kin')).toBeInTheDocument()
    expect(screen.getByText('2 members')).toBeInTheDocument()
    expect(screen.getByText('Old Folk')).toBeInTheDocument()
    expect(screen.getByText('Faded into memory')).toBeInTheDocument()
    expect(screen.getByText(/1 living clan - 1 faded/)).toBeInTheDocument()
  })

  it('refreshes membership once per second', () => {
    worldRef.current.clans = [{ id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    render(<ClanPanel />)
    expect(screen.getByText('0 members')).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures.push(createMockCreature({ clanId: 'a' }))
      vi.advanceTimersByTime(1000)
    })

    expect(screen.getByText('1 member')).toBeInTheDocument()
  })
})
