import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { LineageTreeModal } from './LineageTreeModal'
import { worldRef } from '../engine/worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'
import type { LineageNode } from '../types'

const node = (id: string, parentId: string | null, generation = 1): LineageNode => ({
  id, parentId, name: id, generation, diet: 'HERBIVORE',
  movement: 'CRAWLER', size: 'MEDIUM', hueShift: 0, bornAt: 0,
})

describe('LineageTreeModal', () => {
  beforeEach(() => {
    worldRef.current = createMockWorld({
      creatures: [createMockCreature({ id: 'focus' }), createMockCreature({ id: 'kid' })],
    })
    worldRef.current.lineage = [
      node('grandma', null, 1),
      node('mom', 'grandma', 2),
      node('focus', 'mom', 3),
      node('kid', 'focus', 4),
    ]
  })

  it('shows the focus with its ancestors and descendants', () => {
    render(<LineageTreeModal focusId="focus" onClose={vi.fn()} />)

    expect(screen.getByRole('dialog', { name: 'Family tree' })).toBeInTheDocument()
    expect(screen.getByText('focus - Generation 3')).toBeInTheDocument()
    expect(screen.getByText('Ancestors')).toBeInTheDocument()
    expect(screen.getByText('Descendants (1)')).toBeInTheDocument()
  })

  it('marks living and perished family members', () => {
    render(<LineageTreeModal focusId="focus" onClose={vi.fn()} />)

    // focus and kid are alive; mom and grandma are not in the world any more.
    expect(document.querySelectorAll('.lineage-dot.alive')).toHaveLength(2)
    expect(document.querySelectorAll('.lineage-dot.dead')).toHaveLength(2)
  })

  it('shows an empty state when nothing is recorded', () => {
    worldRef.current.lineage = []

    render(<LineageTreeModal focusId="focus" onClose={vi.fn()} />)

    expect(screen.getByText(/No recorded family yet/)).toBeInTheDocument()
  })

  it('closes from its button and from Escape', () => {
    const onClose = vi.fn()
    render(<LineageTreeModal focusId="focus" onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: 'Close family tree' }))
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
