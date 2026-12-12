import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { EcosystemBadges } from './EcosystemBadges'
import { worldRef } from '../engine/worldRef'
import { useUIStore } from '../store/useUIStore'
import { createMockCreature } from '../test/factories'

const originalCreatures = worldRef.current.creatures

describe('EcosystemBadges', () => {
  beforeEach(() => {
    worldRef.current.creatures = []
    useUIStore.setState({ selectedCreatureId: null })
  })

  afterEach(() => {
    worldRef.current.creatures = originalCreatures
    vi.restoreAllMocks()
  })

  it('renders no badges while the world is empty', () => {
    render(<EcosystemBadges creatureCount={0} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('uses the singular label for one creature', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'c1' })]
    render(<EcosystemBadges creatureCount={1} />)
    expect(screen.getByRole('button', { name: '1 creature' })).toBeInTheDocument()
  })

  it('opens the roster and selects a creature', () => {
    worldRef.current.creatures = [
      createMockCreature({ id: 'c1', name: 'Fang' }),
      createMockCreature({ id: 'c2', name: 'Moss' }),
    ]
    render(<EcosystemBadges creatureCount={2} />)

    fireEvent.click(screen.getByRole('button', { name: '2 creatures' }))
    expect(screen.getByRole('dialog', { name: 'Living creatures' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Fang/ }))

    expect(useUIStore.getState().selectedCreatureId).toBe('c1')
    expect(screen.queryByRole('dialog', { name: 'Living creatures' })).not.toBeInTheDocument()
  })

  it('explains the diversity grade', () => {
    worldRef.current.creatures = [
      createMockCreature({ id: 'c1', diet: 'HERBIVORE', movement: 'CRAWLER', size: 'SMALL' }),
      createMockCreature({ id: 'c2', diet: 'CARNIVORE', movement: 'HOPPER', size: 'MEDIUM' }),
      createMockCreature({ id: 'c3', diet: 'OMNIVORE', movement: 'PACER', size: 'LARGE' }),
    ]
    render(<EcosystemBadges creatureCount={3} />)

    fireEvent.click(screen.getByRole('button', { name: /Diversity/ }))

    const dialog = screen.getByRole('dialog', { name: 'Diversity explained' })
    expect(dialog).toHaveTextContent('27 possible')
    expect(dialog).toHaveTextContent('3 of 27')
    expect(dialog).toHaveTextContent('1 herbivores')
    expect(dialog).toHaveTextContent('1 omnivores')
    expect(dialog).toHaveTextContent('1 carnivores')
  })

  it('closes a popover on a second click, on Escape or on an outside press', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'c1' })]
    render(<EcosystemBadges creatureCount={1} />)
    const badge = screen.getByRole('button', { name: '1 creature' })

    fireEvent.click(badge)
    expect(screen.getByRole('dialog', { name: 'Living creatures' })).toBeInTheDocument()
    fireEvent.click(badge)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(badge)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(badge)
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes from the popover close button', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'c1' })]
    render(<EcosystemBadges creatureCount={1} />)
    fireEvent.click(screen.getByRole('button', { name: '1 creature' }))

    fireEvent.click(screen.getByRole('button', { name: 'Close creature list' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
