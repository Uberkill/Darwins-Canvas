import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../renderer/imageCache', () => ({ generateTintedImage: vi.fn() }))

import { BreedingPanel } from './BreedingPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockCreature, createMockWorld } from '../../test/factories'
import { LAB_ADULT_AGE } from '../../engine/breeding'

describe('BreedingPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.lineage = []
    worldRef.current.creatures = [
      createMockCreature({ id: 'a', name: 'Fang', age: LAB_ADULT_AGE }),
      createMockCreature({ id: 'b', name: 'Moss', age: LAB_ADULT_AGE }),
    ]
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('previews and breeds a selected pair', () => {
    render(<BreedingPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Fang as parent A' }))
    fireEvent.click(screen.getByRole('button', { name: 'Moss as parent B' }))

    expect(screen.getByText(/Fang x Moss - Gen 2/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Breed' }))

    expect(worldRef.current.creatures).toHaveLength(3)
  })

  it('explains why a pair cannot breed', () => {
    worldRef.current.creatures = [
      createMockCreature({ id: 'a', name: 'Fang', age: LAB_ADULT_AGE }),
      createMockCreature({ id: 'b', name: 'Moss', age: 1 }),
    ]
    render(<BreedingPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Fang as parent A' }))
    fireEvent.click(screen.getByRole('button', { name: 'Moss as parent B' }))

    expect(screen.getByText('Both parents must be adults.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Breed' })).toBeDisabled()
  })

  it('toggles a parent off when picked twice', () => {
    render(<BreedingPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Fang as parent A' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fang as parent A' }))

    expect(screen.getByText('A: Pick a parent')).toBeInTheDocument()
  })
})
