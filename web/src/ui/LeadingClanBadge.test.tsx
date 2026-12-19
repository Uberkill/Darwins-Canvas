import { act, render, screen } from '@testing-library/react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { LeadingClanBadge } from './LeadingClanBadge'
import { worldRef } from '../engine/worldRef'
import { BUILD_ORDER } from '../engine/settlements'
import type { Clan, Structure } from '../types'

const original = {
  clans: worldRef.current.clans,
  structures: worldRef.current.structures,
  relations: worldRef.current.relations,
}

const clan = (id: string, name: string): Clan => ({ id, name, color: '#FF6B9E', foundedAt: 0 })

let ids = 0
const structure = (clanId: string, type: Structure['type']): Structure => ({
  id: `s${++ids}`, type, x: 0, y: 0, clanId, health: 1, maxHealth: 1, progress: 1, wood: 0,
})

describe('LeadingClanBadge', () => {
  beforeEach(() => {
    worldRef.current.clans = []
    worldRef.current.structures = []
    worldRef.current.relations = []
  })

  afterEach(() => {
    worldRef.current.clans = original.clans
    worldRef.current.structures = original.structures
    worldRef.current.relations = original.relations
  })

  it('shows the clan with the most structures, its stage and next need', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin'), clan('b', 'Moss Folk')]
    worldRef.current.structures = [
      structure('a', 'NEST'),
      structure('b', 'NEST'),
      structure('b', 'FARM'),
    ]

    render(<LeadingClanBadge />)

    expect(screen.getByText('Moss Folk')).toBeInTheDocument()
    expect(screen.getByText(/Settlement - next: Mine/)).toBeInTheDocument()
  })

  it('shows a war before the next building', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin'), clan('b', 'Moss Folk')]
    worldRef.current.structures = [structure('a', 'NEST')]
    worldRef.current.relations = [{ a: 'a', b: 'b', value: -80 }]

    render(<LeadingClanBadge />)

    expect(screen.getByText(/Camp - at war with Moss Folk/)).toBeInTheDocument()
  })

  it('renders nothing when every clan has faded', () => {
    worldRef.current.clans = [{ ...clan('a', 'Ember Kin'), extinctAt: 5 }]

    const { container } = render(<LeadingClanBadge />)

    expect(container).toBeEmptyDOMElement()
  })

  it('names an ally once the city is complete', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin'), clan('b', 'Moss Folk')]
    worldRef.current.structures = BUILD_ORDER.map((type) => structure('a', type))
    worldRef.current.relations = [{ a: 'a', b: 'b', value: 60 }]

    render(<LeadingClanBadge />)

    expect(screen.getByText(/City-state - allied with Moss Folk/)).toBeInTheDocument()
  })

  it('settles on peace when nothing is pending', () => {
    worldRef.current.clans = [clan('a', 'Ember Kin')]
    worldRef.current.structures = BUILD_ORDER.map((type) => structure('a', type))

    render(<LeadingClanBadge />)

    expect(screen.getByText(/City-state - at peace/)).toBeInTheDocument()
  })

  it('refreshes on its own second', () => {
    vi.useFakeTimers()
    try {
      worldRef.current.clans = [clan('a', 'Ember Kin')]
      render(<LeadingClanBadge />)
      act(() => { vi.advanceTimersByTime(1100) })
      expect(screen.getByText('Ember Kin')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
