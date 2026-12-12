import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SpeciesGrid } from './SpeciesGrid'
import type { CollectionMeta } from '../collectionDB'

const meta = (over: Partial<CollectionMeta> = {}): CollectionMeta => ({
  id: 'c1', catalogId: 1, name: 'Potato', size: 'MEDIUM', movement: 'CRAWLER',
  diet: 'HERBIVORE', dateSaved: 0, ...over,
})

describe('SpeciesGrid', () => {
  it('shows every archetype locked with nothing collected', () => {
    render(<SpeciesGrid metadata={[]} />)

    expect(screen.getByText('0 of 27 species documented')).toBeInTheDocument()
    expect(screen.getAllByText('Undiscovered')).toHaveLength(27)
  })

  it('reveals the parallel of a collected species', () => {
    render(<SpeciesGrid metadata={[meta()]} />)

    expect(screen.getByText('1 of 27 species documented')).toBeInTheDocument()
    expect(screen.getByText('Common Creeping Grazer')).toBeInTheDocument()
    expect(screen.getByText('Carrying Capacity')).toBeInTheDocument()
    expect(screen.getAllByText('Undiscovered')).toHaveLength(26)
  })
})
