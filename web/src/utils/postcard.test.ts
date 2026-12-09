import { describe, it, expect } from 'vitest'
import { getPostcardCaption, gradeColor } from './postcard'
import type { Creature, WorldState } from '../types'

const creature = (diet: Creature['diet'], generation = 1): Creature => ({
  id: `${diet}-${Math.random()}`,
  diet,
  movement: 'CRAWLER',
  size: 'MEDIUM',
  generation,
} as Creature)

const asWorld = (creatures: Creature[], totalTime = 150): WorldState => ({
  totalTime,
  creatures,
} as WorldState)

describe('postcard', () => {
  it('builds a caption from the world digest', () => {
    const caption = getPostcardCaption(
      asWorld([creature('HERBIVORE', 2), creature('CARNIVORE'), creature('OMNIVORE')]),
      'My Terrarium',
    )
    expect(caption.title).toBe('My Terrarium')
    expect(caption.subtitle).toBe('Day 2 - 2 min of evolution')
    expect(caption.stats).toBe('H 1  C 1  O 1  -  Gen 2')
    expect(caption.grade).toBe('Biodiversity C')
  })

  it('rolls the day counter over with the day-night cycle', () => {
    const caption = getPostcardCaption(asWorld([], 900), 'Long Haul')
    expect(caption.subtitle.startsWith('Day 8')).toBe(true)
  })

  it('gives each grade a distinct color', () => {
    const colors = (['S', 'A', 'B', 'C', 'D'] as const).map(gradeColor)
    expect(new Set(colors).size).toBe(5)
  })
})
