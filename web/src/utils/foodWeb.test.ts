import { describe, expect, it } from 'vitest'
import { buildFoodWeb, dietEats, dietEatenBy } from './foodWeb'
import { createMockCreature } from '../test/factories'

describe('foodWeb', () => {
  it('groups creatures into one row per species cluster', () => {
    const rows = buildFoodWeb([
      createMockCreature({ diet: 'HERBIVORE', movement: 'CRAWLER', size: 'MEDIUM' }),
      createMockCreature({ diet: 'HERBIVORE', movement: 'CRAWLER', size: 'MEDIUM' }),
      createMockCreature({ diet: 'CARNIVORE', movement: 'HOPPER', size: 'LARGE' }),
    ])

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ diet: 'HERBIVORE', movement: 'CRAWLER', size: 'MEDIUM', count: 2 })
    expect(rows[1]).toMatchObject({ diet: 'CARNIVORE', movement: 'HOPPER', size: 'LARGE', count: 1 })
  })

  it('sorts by live count, then by key', () => {
    const rows = buildFoodWeb([
      createMockCreature({ diet: 'CARNIVORE' }),
      createMockCreature({ diet: 'HERBIVORE' }),
      createMockCreature({ diet: 'HERBIVORE' }),
    ])

    expect(rows[0].count).toBe(2)
    expect(rows[0].diet).toBe('HERBIVORE')
  })

  it('describes what each diet eats and what eats it', () => {
    expect(dietEats('HERBIVORE')).toEqual(['Plants'])
    expect(dietEats('OMNIVORE')).toContain('Meat')
    expect(dietEats('CARNIVORE')).toContain('Herbivores')

    expect(dietEatenBy('HERBIVORE')).toContain('Carnivores')
    expect(dietEatenBy('OMNIVORE')).toContain('Carnivores')
    expect(dietEatenBy('CARNIVORE')).toEqual(['Carnivores when starving'])
  })

  it('carries the links onto every row', () => {
    const [row] = buildFoodWeb([createMockCreature({ diet: 'OMNIVORE' })])
    expect(row.eats).toEqual(dietEats('OMNIVORE'))
    expect(row.eatenBy).toEqual(dietEatenBy('OMNIVORE'))
  })

  it('returns nothing for an empty world', () => {
    expect(buildFoodWeb([])).toEqual([])
  })
})
