import { describe, expect, it } from 'vitest'
import { canAfford, creditDevotion, emptyDevotion, spendDevotion } from './devotion'
import { createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

describe('devotion', () => {
  it('starts empty', () => {
    expect(emptyDevotion()).toEqual({ faith: 0, fear: 0 })
  })

  it('credits and clamps at zero', () => {
    const world = createMockWorld()

    expect(creditDevotion(world, 'faith', 5)).toBe(5)
    expect(creditDevotion(world, 'faith', -10)).toBe(0)
    expect(creditDevotion(world, 'fear', 3)).toBe(3)
  })

  it('initializes a world that predates the pool', () => {
    const world = { ...createMockWorld(), devotion: undefined } as unknown as WorldState

    expect(canAfford(world, 'faith', 1)).toBe(false)
    expect(creditDevotion(world, 'faith', 2)).toBe(2)
    expect(world.devotion).toEqual({ faith: 2, fear: 0 })
  })

  it('spends only what is banked', () => {
    const world = createMockWorld()
    creditDevotion(world, 'fear', 4)

    expect(canAfford(world, 'fear', 4)).toBe(true)
    expect(spendDevotion(world, 'fear', 5)).toBe(false)
    expect(spendDevotion(world, 'fear', 4)).toBe(true)
    expect(world.devotion.fear).toBe(0)
  })
})
