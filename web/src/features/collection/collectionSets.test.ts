import { describe, it, expect } from 'vitest'
import { computeCollectionSets } from './collectionSets'
import type { CollectionMeta } from './collectionDB'

const meta = (
  diet: CollectionMeta['diet'],
  movement: CollectionMeta['movement'],
  size: CollectionMeta['size'],
): CollectionMeta => ({
  id: `${diet}-${movement}-${size}-${Math.random()}`,
  name: 'Test',
  diet,
  movement,
  size,
  dateSaved: 0,
})

describe('computeCollectionSets', () => {
  it('reports empty progress for an empty collection', () => {
    const sets = computeCollectionSets([])
    expect(sets.diet.owned).toBe(0)
    expect(sets.species.owned).toBe(0)
    expect(sets.species.total).toBe(27)
    expect(sets.diet.complete).toBe(false)
  })

  it('counts distinct traits, not duplicates', () => {
    const sets = computeCollectionSets([
      meta('HERBIVORE', 'CRAWLER', 'SMALL'),
      meta('HERBIVORE', 'CRAWLER', 'SMALL'),
    ])
    expect(sets.diet.owned).toBe(1)
    expect(sets.movement.owned).toBe(1)
    expect(sets.size.owned).toBe(1)
    expect(sets.species.owned).toBe(1)
  })

  it('completes every set when all 27 species are collected', () => {
    const all: CollectionMeta[] = []
    for (const diet of ['HERBIVORE', 'CARNIVORE', 'OMNIVORE'] as const) {
      for (const movement of ['CRAWLER', 'HOPPER', 'PACER'] as const) {
        for (const size of ['SMALL', 'MEDIUM', 'LARGE'] as const) {
          all.push(meta(diet, movement, size))
        }
      }
    }
    const sets = computeCollectionSets(all)
    expect(sets.diet.complete).toBe(true)
    expect(sets.movement.complete).toBe(true)
    expect(sets.size.complete).toBe(true)
    expect(sets.species.complete).toBe(true)
  })
})
