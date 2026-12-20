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

  it('a mourned creature leaves a second carrion', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', health: -1, hunger: 0, knowledge: ['MOURNING'] })
    const world = createMockWorld({ creatures: [herb] })

    simulate(world, 1 / 60)

    expect(world.plants.filter((plant) => plant.type === 'MEAT')).toHaveLength(2)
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

  it('attributes a natural death in water to drowning', () => {
    const swimmer = createMockCreature({ health: -1, hunger: 60, age: 5, maxAge: 600, x: 150, y: 150 })
    const world = createMockWorld({ creatures: [swimmer] })
    world.scratchpad.terrain = new Uint8Array(20 * 10) // every cell is water (0)
    world.scratchpad.terrainWidth = 20
    world.scratchpad.terrainHeight = 10

    simulate(world, 1 / 60)

    expect(world.journal?.some(e => e.textKey === 'drowned')).toBe(true)
  })

  it('does not blame drowning when an event dealt the killing damage', () => {
    const victim = createMockCreature({
      health: -1, hunger: 60, age: 5, maxAge: 600, x: 150, y: 150, lastDamageCause: 'EVENT',
    })
    const world = createMockWorld({ creatures: [victim] })
    world.scratchpad.terrain = new Uint8Array(20 * 10) // all water
    world.scratchpad.terrainWidth = 20
    world.scratchpad.terrainHeight = 10

    simulate(world, 1 / 60)

    expect(world.journal?.some(e => e.textKey === 'perished')).toBe(true)
    expect(world.journal?.some(e => e.textKey === 'drowned')).toBe(false)
  })

  it('leaves an unexplained natural death as perished', () => {
    const creature = createMockCreature({ health: -1, hunger: 60, age: 5, maxAge: 600 })
    const world = createMockWorld({ creatures: [creature] })

    simulate(world, 1 / 60)

    expect(world.journal?.some(e => e.textKey === 'perished')).toBe(true)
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

describe('simulate edge paths', () => {
  it('sanitizes corrupt creatures instead of propagating NaN', () => {
    const broken = createMockCreature({ id: 'broken', health: Number.NaN })
    const world = createMockWorld({ creatures: [broken] })

    simulate(world, 1 / 60)

    for (const c of world.creatures) {
      expect(Number.isFinite(c.health)).toBe(true)
      expect(Number.isFinite(c.maxHealth)).toBe(true)
    }
  })

  it('clamps entities when the bounds changed', () => {
    const stray = createMockCreature({ id: 'stray', x: 999999, y: 999999 })
    const world = createMockWorld({ creatures: [stray], flags: { boundsChanged: true } })

    simulate(world, 1 / 60)

    expect(world.creatures[0].x).toBeLessThanOrEqual(world.worldWidth)
    expect(world.creatures[0].y).toBeLessThanOrEqual(world.worldHeight)
    expect(world.flags.boundsChanged).toBe(false)
  })

  it('drives the pacer and courting gaits', () => {
    const courting = createMockCreature({ id: 'courting', behavior: 'COURTING' })
    const pacer = createMockCreature({ id: 'pacer', movement: 'PACER' })
    const world = createMockWorld({ creatures: [courting, pacer] })

    expect(() => simulate(world, 1 / 60)).not.toThrow()
  })

  it('skips movement for a dragged creature', () => {
    const dragged = createMockCreature({ id: 'dragged', x: 500, y: 500 })
    const world = createMockWorld({ creatures: [dragged], draggedEntityId: 'dragged' })

    simulate(world, 1 / 60)

    expect(world.creatures.find((c) => c.id === 'dragged')).toMatchObject({ x: 500, y: 500 })
  })

  it('decays visual effects and expires the lure', () => {
    const world = createMockWorld()
    world.activeLure = { x: 1, y: 1, timer: 0.01 }
    world.visualEffects = [{ id: 'e', type: 'HEAL', x: 1, y: 1, timer: 0.01, maxTimer: 1, seed: 1 }]

    simulate(world, 1 / 60)

    expect(world.activeLure).toBeNull()
    expect(world.visualEffects).toHaveLength(0)
  })
})
