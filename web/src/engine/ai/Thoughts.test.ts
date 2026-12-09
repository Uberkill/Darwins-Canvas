import { describe, it, expect, vi, beforeEach } from 'vitest'
import { evaluateThoughts } from './Thoughts'
import { createMockWorld, createMockCreature, createMockPlant } from '../../test/factories'
import { SpatialGrid } from '../SpatialGrid'

function makeWorld(creatures: any[] = [], plants: any[] = []) {
  const world = createMockWorld({ creatures, plants })
  world.scratchpad.spatialGrid = new SpatialGrid(2000, 2000, 150)
  for (const c of creatures) world.scratchpad.spatialGrid.insertCreature(c)
  for (const p of plants) world.scratchpad.spatialGrid.insertPlant(p)
  return world
}

describe('evaluateThoughts', () => {
  beforeEach(() => vi.clearAllMocks())

  it('commits to a hunt target for a short window (hysteresis)', () => {
    const hunter = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 50 })
    const preyA = createMockCreature({ id: 'a', diet: 'HERBIVORE', x: 600, y: 500, health: 10, maxHealth: 100 })
    const preyB = createMockCreature({ id: 'b', diet: 'HERBIVORE', x: 560, y: 500, health: 100, maxHealth: 100 })
    const world = makeWorld([hunter, preyA, preyB])
    world.totalTime = 0

    // A wins on score: distance x health ratio.
    let result = evaluateThoughts(hunter, world, 0.1)
    expect(result.targetType).toBe('HUNTS_MEAT')
    expect(result.targetId).toBe('a')

    // A heals, so B would now score better - the lock keeps A for the window.
    preyA.health = 100
    world.totalTime = 0.1
    result = evaluateThoughts(hunter, world, 0.1)
    expect(result.targetId).toBe('a')

    // Once the window expires, the better target wins.
    world.totalTime = 2
    result = evaluateThoughts(hunter, world, 0.1)
    expect(result.targetId).toBe('b')
  })

  it('drops a locked target that died or left sight', () => {
    const hunter = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 50 })
    const prey = createMockCreature({ id: 'a', diet: 'HERBIVORE', x: 600, y: 500 })
    const world = makeWorld([hunter, prey])
    world.totalTime = 0

    expect(evaluateThoughts(hunter, world, 0.1).targetId).toBe('a')

    prey.x = 5000 // far outside sight
    world.totalTime = 0.1
    expect(evaluateThoughts(hunter, world, 0.1).targetId).toBeNull()
  })

  it('leaves sleep decisions to LifeSystem', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE' })
    const world = makeWorld([herb])

    evaluateThoughts(herb, world, 0.8) // night

    expect(herb.behavior).toBe('WANDERING')
  })

  it('spreads panic to nearby creatures of the same diet', () => {
    const caller = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500 })
    const friend = createMockCreature({ diet: 'HERBIVORE', x: 550, y: 500 })
    const predator = createMockCreature({ diet: 'CARNIVORE', size: 'LARGE', x: 560, y: 500 })
    const world = makeWorld([caller, friend, predator])
    world.totalTime = 5

    const result = evaluateThoughts(caller, world, 0.1)

    expect(result.targetType).toBe('FLEE')
    expect(friend.panicTimer).toBeGreaterThan(0)
  })

  it('does not override a target with parental care', () => {
    const parent = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500 })
    const baby = createMockCreature({ id: 'baby', x: 560, y: 500 })
    const plant = createMockPlant({ x: 520, y: 500 })
    parent.careTimer = 10
    parent.careTargetId = 'baby'
    const world = makeWorld([parent, baby], [plant])

    const result = evaluateThoughts(parent, world, 0.1)

    expect(result.targetType).toBe('HUNTS_PLANT') // food comes first; care fills idle time
  })

  it('heads to remembered food when nothing is in sight', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 40 })
    const world = makeWorld([herb])
    world.totalTime = 1
    world.scratchpad.foodMemory = new Map([
      [herb.id, { x: 700, y: 500, kind: 'HUNTS_PLANT', until: 10 }],
    ])

    const result = evaluateThoughts(herb, world, 0.1)

    expect(result.targetType).toBe('HUNTS_PLANT')
    expect(result.targetX).toBe(700)
    expect(result.targetId).toBeNull()
  })

  it('forgets remembered food on arrival or expiry', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 40 })
    const world = makeWorld([herb])
    world.totalTime = 1
    world.scratchpad.foodMemory = new Map([
      [herb.id, { x: 520, y: 500, kind: 'HUNTS_PLANT', until: 10 }],
    ])

    expect(evaluateThoughts(herb, world, 0.1).targetType).toBeNull()
    expect(world.scratchpad.foodMemory!.has(herb.id)).toBe(false)

    world.scratchpad.foodMemory.set(herb.id, { x: 900, y: 500, kind: 'HUNTS_PLANT', until: 1 })
    world.totalTime = 5
    expect(evaluateThoughts(herb, world, 0.1).targetType).toBeNull()
    expect(world.scratchpad.foodMemory!.has(herb.id)).toBe(false)
  })
})
