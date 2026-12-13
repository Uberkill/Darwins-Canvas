import { describe, it, expect } from 'vitest'
import { filterCatalog, sortCatalog } from './catalogFilter'
import type { CollectionMeta } from './collectionDB'

const entry = (over: Partial<CollectionMeta>): CollectionMeta => ({
  id: over.id ?? 'collect_1',
  name: 'Unnamed',
  size: 'MEDIUM',
  movement: 'CRAWLER',
  diet: 'HERBIVORE',
  dateSaved: 0,
  ...over,
})

const sample = [
  entry({ id: 'a', catalogId: 3, name: 'Zebra Fish', dateSaved: 300 }),
  entry({ id: 'b', catalogId: 1, name: 'Alpha Bug', dateSaved: 100 }),
  entry({ id: 'c', catalogId: 2, name: 'Moss Snail', dateSaved: 200 }),
]

describe('filterCatalog', () => {
  it('keeps everything for a blank query', () => {
    expect(filterCatalog(sample, '')).toHaveLength(3)
    expect(filterCatalog(sample, '   ')).toHaveLength(3)
  })

  it('matches names case-insensitively', () => {
    expect(filterCatalog(sample, 'fish').map((item) => item.id)).toEqual(['a'])
    expect(filterCatalog(sample, 'ALPHA').map((item) => item.id)).toEqual(['b'])
  })

  it('trims the query and returns no entries when nothing matches', () => {
    expect(filterCatalog(sample, '  moss  ').map((item) => item.id)).toEqual(['c'])
    expect(filterCatalog(sample, 't-rex')).toEqual([])
  })
})

describe('sortCatalog', () => {
  it('orders by catalog number by default, missing ids first', () => {
    const withLegacy = [
      ...sample,
      entry({ id: 'd', name: 'Legacy' }),
      entry({ id: 'e', name: 'Older legacy' }),
    ]
    expect(sortCatalog(withLegacy, 'catalog').map((item) => item.id)).toEqual([
      'd', 'e', 'b', 'c', 'a',
    ])
  })

  it('orders newest first by save date', () => {
    expect(sortCatalog(sample, 'newest').map((item) => item.id)).toEqual(['a', 'c', 'b'])
  })

  it('orders by name', () => {
    expect(sortCatalog(sample, 'name').map((item) => item.name)).toEqual([
      'Alpha Bug', 'Moss Snail', 'Zebra Fish',
    ])
  })

  it('does not mutate the store array', () => {
    const original = sample.map((item) => item.id)
    sortCatalog(sample, 'name')
    expect(sample.map((item) => item.id)).toEqual(original)
  })
})
