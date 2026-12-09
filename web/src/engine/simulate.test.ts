import { describe, it, expect, vi, beforeEach } from 'vitest'
import { simulate } from './simulate'
import { createMockWorld, createMockCreature, createMockPlant } from '../test/factories'

vi.mock('./audioEngine', () => ({
  audio: {
    playLevelUp: vi.fn(),
    playCreatureEvent: vi.fn(),
    playBGM: vi.fn(),
    updateTimeOfDay: vi.fn(),
  }
}))

describe('simulate integration (Marathon Test)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should run 10,000 frames with a heavy ecosystem without crashing or producing NaN', () => {
    // 10 carnivores, 10 herbivores, 50 plants
    const creatures = []
    for (let i = 0; i < 10; i++) creatures.push(createMockCreature({ diet: 'CARNIVORE', name: `Carnivore ${i}` }))
    for (let i = 0; i < 10; i++) creatures.push(createMockCreature({ diet: 'HERBIVORE', name: `Herbivore ${i}` }))
    
    const plants = []
    for (let i = 0; i < 50; i++) plants.push(createMockPlant())

    const world = createMockWorld({ creatures, plants })
    const dtSec = 1 / 60

    expect(() => {
      for (let frame = 0; frame < 10000; frame++) {
        simulate(world, dtSec)
        
        // At interval, explicitly verify no NaNs are creeping into the positions
        if (frame % 1000 === 0) {
          for (const c of world.creatures) {
            expect(Number.isNaN(c.x)).toBe(false)
            expect(Number.isNaN(c.y)).toBe(false)
            expect(Number.isNaN(c.health)).toBe(false)
          }
        }
      }
    }).not.toThrow()

    // Ensure simulation actually progressed
    expect(world.totalTime).toBeCloseTo(10000 / 60)
  })

  it('a starved creature leaves carrion and counts as a starvation death', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', health: -1, hunger: 0 })
    const world = createMockWorld({ creatures: [herb] })

    simulate(world, 1 / 60)

    expect(world.analytics.currentSecondAccumulator.starvationHerb).toBe(1)
    expect(world.plants.some(p => p.type === 'MEAT')).toBe(true)
    expect(world.creatures.find(c => c.id === herb.id)).toBeUndefined()
  })

  it('an old-age death leaves carrion but is not reported as starvation', () => {
    // Health is gone but hunger is fine: old age / drowning / corruption, not starvation.
    const elder = createMockCreature({ diet: 'HERBIVORE', health: -1, hunger: 60, age: 900, maxAge: 600 })
    const world = createMockWorld({ creatures: [elder] })

    simulate(world, 1 / 60)

    expect(world.analytics.currentSecondAccumulator.starvationHerb).toBe(0)
    expect(world.plants.some(p => p.type === 'MEAT')).toBe(true)
    expect(world.creatures.find(c => c.id === elder.id)).toBeUndefined()
  })

  it('a creature that died this tick cannot attack before removal', () => {
    // Deaths are resolved at the end of the frame, so a corpse used to get one
    // more bite in (and could even kill and eat its victim).
    const corpse = createMockCreature({ diet: 'CARNIVORE', health: -1, hunger: 80, damage: 100, x: 500, y: 500 })
    const victim = createMockCreature({ diet: 'HERBIVORE', health: 100, x: 505, y: 500 })
    const world = createMockWorld({ creatures: [corpse, victim] })

    simulate(world, 1 / 60)

    const alive = world.creatures.find(c => c.id === victim.id)
    expect(alive?.health).toBe(100)
  })

  it('a sleeping hopper lands instead of staying airborne', () => {
    // z > 30 makes a creature untargetable, so a hopper asleep mid-hop was
    // invulnerable and floating for the whole nap.
    const hopper = createMockCreature({
      movement: 'HOPPER', behavior: 'SLEEPING', z: 60, hopPhase: Math.PI / 2,
    })
    const world = createMockWorld({ creatures: [hopper] })
    world.timeOfDay = 0.8 // night: the resolver keeps it asleep

    simulate(world, 1 / 60)

    expect(hopper.behavior).toBe('SLEEPING') // guard: the nap must not have ended
    expect(hopper.z).toBe(0)
  })
})
