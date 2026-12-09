import { describe, it, expect } from 'vitest'
import { JournalSystem } from './JournalSystem'
import type { Creature, WorldState } from '../../types'

const creature = (diet: Creature['diet'], health = 100): Creature => ({
  id: `${diet}-${Math.random()}`,
  health,
  diet,
} as Creature)

const asWorld = (over: Partial<WorldState> = {}): WorldState => ({
  totalTime: 0,
  weather: 'CLEAR',
  creatures: [],
  scratchpad: {},
  ...over,
} as WorldState)

describe('JournalSystem', () => {
  it('runs its checks at most once per second', () => {
    const world = asWorld({ creatures: [creature('HERBIVORE')] })
    JournalSystem.update(world, 0.4)
    expect(world.scratchpad.lastDietCounts).toBeUndefined()
    JournalSystem.update(world, 0.7)
    expect(world.scratchpad.lastDietCounts).toEqual({ herbivore: 1, carnivore: 0, omnivore: 0 })
  })

  it('records an extinction once a population goes from alive to zero', () => {
    const world = asWorld({ creatures: [creature('CARNIVORE')] })
    JournalSystem.update(world, 1) // baseline
    expect(world.journal).toBeUndefined()

    world.creatures = [creature('HERBIVORE')]
    JournalSystem.update(world, 1)
    expect(world.journal).toHaveLength(1)
    expect(world.journal![0].type).toBe('EXTINCTION')
    expect(world.journal![0].data).toEqual({ diet: 'carnivore' })

    JournalSystem.update(world, 1)
    expect(world.journal).toHaveLength(1) // no repeat while still extinct
  })

  it('records weather changes after a baseline', () => {
    const world = asWorld()
    JournalSystem.update(world, 1)
    world.weather = 'RAIN'
    JournalSystem.update(world, 1)
    expect(world.journal![0].type).toBe('WEATHER')
    expect(world.journal![0].data).toEqual({ weather: 'rain' })
  })

  it('ignores dead creatures when counting', () => {
    const world = asWorld({ creatures: [creature('HERBIVORE', 0)] })
    JournalSystem.update(world, 1)
    expect(world.scratchpad.lastDietCounts).toEqual({ herbivore: 0, carnivore: 0, omnivore: 0 })
  })
})
