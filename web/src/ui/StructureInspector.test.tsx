import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { StructureInspector } from './StructureInspector'
import { useUIStore } from '../store/useUIStore'
import { worldRef } from '../engine/worldRef'
import type { Clan, Structure } from '../types'

const original = {
  clans: worldRef.current.clans,
  structures: worldRef.current.structures,
  creatures: worldRef.current.creatures,
}

const clan: Clan = {
  id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0,
  tradition: 'WARLIKE', stockpile: { wood: 7, stone: 2 },
}

const structure: Structure = {
  id: 's1', type: 'NEST', x: 0, y: 0, clanId: 'clan-a',
  health: 100, maxHealth: 120, progress: 1, wood: 4,
}

describe('StructureInspector', () => {
  beforeEach(() => {
    worldRef.current.clans = [clan]
    worldRef.current.structures = [structure]
    worldRef.current.creatures = []
    useUIStore.setState({ selectedStructureId: null, selectedCreatureId: null })
  })

  afterEach(() => {
    worldRef.current.clans = original.clans
    worldRef.current.structures = original.structures
    worldRef.current.creatures = original.creatures
    useUIStore.setState({ selectedStructureId: null, selectedCreatureId: null })
  })

  it('renders nothing without a selection', () => {
    const { container } = render(<StructureInspector />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the building, its clan, stage and health', () => {
    useUIStore.setState({ selectedStructureId: 's1' })
    render(<StructureInspector />)

    expect(screen.getByText('Nest')).toBeInTheDocument()
    expect(screen.getByText('Ember Kin')).toBeInTheDocument()
    expect(screen.getByText('warlike')).toBeInTheDocument()
    expect(screen.getByText(/Camp/)).toBeInTheDocument()
    expect(screen.getByText(/Health - 100\/120/)).toBeInTheDocument()
    expect(screen.getByText(/7 wood - 2 stone/)).toBeInTheDocument()
  })

  it('shows a construction site with its delivered materials', () => {
    worldRef.current.structures = [{ ...structure, progress: 0.5, wood: 2, stone: 1 }]
    useUIStore.setState({ selectedStructureId: 's1' })
    render(<StructureInspector />)

    expect(screen.getByText(/Building - 50%/)).toBeInTheDocument()
    expect(screen.getByText(/Wood 2\/4/)).toBeInTheDocument()
  })

  it('clears the selection when the structure disappears', async () => {
    useUIStore.setState({ selectedStructureId: 's1' })
    worldRef.current.structures = []
    render(<StructureInspector />)

    await waitFor(() => expect(useUIStore.getState().selectedStructureId).toBeNull())
  })

  it('closes on request', () => {
    useUIStore.setState({ selectedStructureId: 's1' })
    render(<StructureInspector />)

    fireEvent.click(screen.getByRole('button', { name: 'Close structure details' }))

    expect(useUIStore.getState().selectedStructureId).toBeNull()
  })
})
