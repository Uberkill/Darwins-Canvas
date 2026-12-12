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

  it('counts a clan\'s finished structures', () => {
    worldRef.current.clans = [{ id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    worldRef.current.creatures = [createMockCreature({ clanId: 'a' })]
    worldRef.current.structures = [
      { id: 's1', type: 'NEST', x: 0, y: 0, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 4 },
      { id: 's2', type: 'NEST', x: 0, y: 0, clanId: 'a', health: 1, maxHealth: 1, progress: 0.2, wood: 1 },
    ]

    render(<ClanPanel />)

    expect(screen.getByText('1 member - 1 structure')).toBeInTheDocument()
    expect(screen.getByText('Camp')).toBeInTheDocument()
    expect(screen.getByText('Nest')).toBeInTheDocument()
  })

  it('shows the nest stockpile and the next building', () => {
    worldRef.current.clans = [{
      id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0,
      stockpile: { wood: 5, stone: 1 },
    }]
    worldRef.current.creatures = [createMockCreature({ clanId: 'a' })]
    worldRef.current.structures = [
      { id: 's1', type: 'NEST', x: 0, y: 0, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 4 },
    ]

    render(<ClanPanel />)

    expect(screen.getByLabelText('Stockpile: 5 wood, 1 stone')).toBeInTheDocument()
    expect(screen.getByText('Next: Farm')).toBeInTheDocument()
  })

  it('shows the memes a clan still holds and its culture progress', () => {
    worldRef.current.clans = [{
      id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0,
      culture: 5, discovered: ['FORAGING', 'KINSHIP'],
    }]
    worldRef.current.creatures = [createMockCreature({ clanId: 'a', knowledge: ['FORAGING'] })]

    render(<ClanPanel />)

    expect(screen.getByText('Foraging')).toBeInTheDocument()
    // Kinship has no living holder, so it is not claimed as known.
    expect(screen.queryByText('Kinship')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Culture 5 of 30')).toBeInTheDocument()
    expect(screen.getByText(/1 idea/)).toBeInTheDocument()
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
