import { render, screen, act, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettlementPanel } from './SettlementPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockCreature, createMockWorld } from '../../test/factories'
import type { Structure } from '../../types'

function structure(over: Partial<Structure> = {}): Structure {
  return {
    id: 's1', type: 'NEST', x: 0, y: 0, clanId: 'a',
    health: 120, maxHealth: 120, progress: 1, wood: 4,
    ...over,
  }
}

describe('SettlementPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.clans = []
    worldRef.current.creatures = []
    worldRef.current.structures = []
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('shows an empty state', () => {
    render(<SettlementPanel />)
    expect(screen.getByText(/No clans yet/)).toBeInTheDocument()
    expect(screen.getByText('0 settlements - 0 structures')).toBeInTheDocument()
  })

  it('shows a clan stage, building ladder, stockpile and next requirement', () => {
    worldRef.current.clans = [{
      id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0,
      stockpile: { wood: 5, stone: 1 }, devotion: 30,
    }]
    worldRef.current.devotion = { faith: 4, fear: 2 }
    worldRef.current.creatures = [
      createMockCreature({ clanId: 'a' }),
      createMockCreature({ clanId: 'a' }),
    ]
    worldRef.current.structures = [structure({ clanId: 'a' })]
    worldRef.current.scratchpad.workOrders = new Map([['w1', {
      structureId: 's1', phase: 'BUILD', resource: 'WOOD',
      gatherX: 0, gatherY: 0, timer: 0, carried: 0, fromStockpile: false,
    }]])

    render(<SettlementPanel />)

    expect(screen.getByText('Ember Kin')).toBeInTheDocument()
    expect(screen.getByLabelText('Stage Camp')).toBeInTheDocument()
    expect(screen.getByLabelText('Civilization ladder, leading stage Camp')).toBeInTheDocument()
    expect(screen.getByText('City-state')).toBeInTheDocument()
    expect(screen.getByText('2 members - 1 working')).toBeInTheDocument()
    expect(screen.getByLabelText('Nest: built')).toBeInTheDocument()
    expect(screen.getByLabelText('Farm: empty')).toBeInTheDocument()
    expect(screen.getByText('Next: Farm')).toBeInTheDocument()
    expect(screen.getByLabelText('Stockpile: 5 wood, 1 stone')).toBeInTheDocument()
    expect(screen.getByLabelText('Faith 4, Fear 2')).toBeInTheDocument()
    expect(screen.getByLabelText('Devotion: 30')).toBeInTheDocument()
    expect(screen.getByText('1 settlement - 1 structure')).toBeInTheDocument()
  })

  it('shows construction progress without counting the structure as built', () => {
    worldRef.current.clans = [{ id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    worldRef.current.structures = [
      structure({ clanId: 'a' }),
      structure({ id: 's2', type: 'FARM', clanId: 'a', progress: 0.5, wood: 2 }),
    ]

    render(<SettlementPanel />)

    expect(screen.getByLabelText('Farm: building')).toBeInTheDocument()
    expect(screen.getByLabelText('Stage Camp')).toBeInTheDocument()
    expect(screen.getByText('1 settlement - 1 structure')).toBeInTheDocument()
  })

  it('blesses a clan when it can afford it', () => {
    worldRef.current.clans = [{
      id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0,
      stockpile: { wood: 0, stone: 0 },
    }]
    worldRef.current.structures = [structure({ clanId: 'a', x: 0, y: 0 })]
    worldRef.current.devotion = { faith: 20, fear: 0 }
    render(<SettlementPanel />)

    const button = screen.getByRole('button', { name: 'Bless Ember Kin' })
    expect(button).toBeEnabled()
    fireEvent.click(button)

    expect(worldRef.current.devotion.faith).toBe(5)
    expect(screen.getByLabelText('Faith 5, Fear 0')).toBeInTheDocument()
  })

  it('disables the blessing below its cost', () => {
    worldRef.current.clans = [{
      id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0,
      stockpile: { wood: 0, stone: 0 },
    }]
    worldRef.current.structures = [structure({ clanId: 'a', x: 0, y: 0 })]
    worldRef.current.devotion = { faith: 3, fear: 0 }
    render(<SettlementPanel />)

    expect(screen.getByRole('button', { name: 'Bless Ember Kin' })).toBeDisabled()
  })

  it('shows a damaged structure', () => {
    worldRef.current.clans = [{ id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    worldRef.current.structures = [structure({ clanId: 'a', health: 60, maxHealth: 120 })]

    render(<SettlementPanel />)

    expect(screen.getByLabelText('Nest: built (50% health)')).toBeInTheDocument()
  })

  it('marks contested territory', () => {
    worldRef.current.clans = [
      { id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 },
      { id: 'b', name: 'Moss Folk', color: '#00D8A1', foundedAt: 0 },
    ]
    worldRef.current.structures = [
      structure({ id: 's1', clanId: 'a', x: 100, y: 100 }),
      structure({ id: 's2', clanId: 'b', x: 400, y: 100 }),
    ]

    render(<SettlementPanel />)

    expect(screen.getAllByLabelText('Contested territory')).toHaveLength(2)
  })

  it('skips clans that faded into memory', () => {
    worldRef.current.clans = [
      { id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 },
      { id: 'b', name: 'Old Folk', color: '#00D8A1', foundedAt: 0, extinctAt: 10 },
    ]

    render(<SettlementPanel />)

    expect(screen.getByText('Ember Kin')).toBeInTheDocument()
    expect(screen.queryByText('Old Folk')).not.toBeInTheDocument()
  })

  it('refreshes once per second', () => {
    worldRef.current.clans = [{ id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    render(<SettlementPanel />)
    expect(screen.getByText('0 members')).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures.push(createMockCreature({ clanId: 'a' }))
      vi.advanceTimersByTime(1000)
    })

    expect(screen.getByText('1 member')).toBeInTheDocument()
  })
})
