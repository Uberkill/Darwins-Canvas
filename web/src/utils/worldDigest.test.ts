import { describe, it, expect } from 'vitest'
import { digestWorld, biodiversityIndex, gradeForBiodiversity, clusterKey, gradeRank } from './worldDigest'
import type { Creature, CreatureSize, DietType, MovementType } from '../types'

const creature = (diet: DietType, movement: MovementType = 'CRAWLER', size: CreatureSize = 'MEDIUM', over: Partial<Creature> = {}): Creature => ({
  id: `${diet}-${movement}-${size}-${Math.random()}`,
  name: 'Test',
  generation: 1,
  level: 1,
  diet,
  movement,
  size,
  ...over,
} as Creature)

describe('worldDigest', () => {
  it('reports an empty world as grade D', () => {
    const digest = digestWorld([])
    expect(digest.total).toBe(0)
    expect(digest.biodiversity).toBe(0)
    expect(digest.grade).toBe('D')
  })

  it('scores a single cluster as zero entropy', () => {
    const digest = digestWorld([creature('HERBIVORE'), creature('HERBIVORE')])
    expect(digest.clusters).toBe(1)
    expect(digest.biodiversity).toBe(0)
    expect(digest.grade).toBe('D')
  })

  it('rewards balanced representation', () => {
    const even = [creature('HERBIVORE'), creature('CARNIVORE'), creature('OMNIVORE')]
    expect(biodiversityIndex(even)).toBeCloseTo(Math.log(3), 5)
    expect(gradeForBiodiversity(Math.log(3))).toBe('C')
  })

  it('reaches S when all 27 clusters are evenly represented', () => {
    const creatures: Creature[] = []
    const diets: DietType[] = ['HERBIVORE', 'CARNIVORE', 'OMNIVORE']
    const movements: MovementType[] = ['CRAWLER', 'HOPPER', 'PACER']
    const sizes: CreatureSize[] = ['SMALL', 'MEDIUM', 'LARGE']
    for (const diet of diets) {
      for (const movement of movements) {
        for (const size of sizes) creatures.push(creature(diet, movement, size))
      }
    }
    const digest = digestWorld(creatures)
    expect(digest.clusters).toBe(27)
    expect(digest.grade).toBe('S')
  })

  it('counts populations, generations and average level', () => {
    const digest = digestWorld([
      creature('HERBIVORE', 'CRAWLER', 'MEDIUM', { generation: 3, level: 5 }),
      creature('HERBIVORE', 'CRAWLER', 'MEDIUM', { generation: 2, level: 1 }),
      creature('CARNIVORE', 'CRAWLER', 'MEDIUM', { generation: 1, level: 2 }),
    ])
    expect(digest.herbivores).toBe(2)
    expect(digest.carnivores).toBe(1)
    expect(digest.omnivores).toBe(0)
    expect(digest.maxGeneration).toBe(3)
    expect(digest.avgLevel).toBeCloseTo(8 / 3, 5)
  })

  it('builds a stable cluster key', () => {
    expect(clusterKey(creature('CARNIVORE', 'HOPPER', 'SMALL'))).toBe('CARNIVORE|HOPPER|SMALL')
  })

  it('ranks grades in order', () => {
    expect(gradeRank('S')).toBeGreaterThan(gradeRank('A'))
    expect(gradeRank('B')).toBeGreaterThan(gradeRank('C'))
    expect(gradeRank('C')).toBeGreaterThan(gradeRank('D'))
    expect(gradeRank('D')).toBe(0)
  })
})
