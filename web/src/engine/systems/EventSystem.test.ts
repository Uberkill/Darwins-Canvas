import { describe, it, expect, afterEach } from 'vitest'
import { EventSystem } from './EventSystem'
import { createMockWorld, createMockCreature, createMockPlant } from '../../test/factories'
import { getPlantCap } from '../../constants'
import { setRandomFn, resetRandom } from '../random'
import type { WorldEventType, WorldState } from '../../types'

const applyPending = (world: WorldState, type: WorldEventType, at = 1) => {
  world.scratchpad.pendingEvent = { type, applyAt: 0 }
  world.scratchpad.nextEventAt = 0
  world.totalTime = at
  EventSystem.update(world, 1 / 60)
}

describe('EventSystem', () => {
  afterEach(() => resetRandom())

  it('waits, telegraphs, then applies an event', () => {
    setRandomFn(() => 0.5)
    const world = createMockWorld()

    EventSystem.update(world, 1 / 60)
    expect(world.scratchpad.nextEventAt).toBe(120)

    world.totalTime = 120
    EventSystem.update(world, 1 / 60)
    expect(world.scratchpad.pendingEvent).toBeDefined()
    expect(world.scratchpad.lastEventType).toBeUndefined()

    world.totalTime = 125
    EventSystem.update(world, 1 / 60)
    expect(world.scratchpad.pendingEvent).toBeUndefined()
    expect(world.scratchpad.lastEventType).toBe('MIGRATION')
    expect(world.scratchpad.nextEventAt).toBeGreaterThan(125)
  })

  it('does nothing when events are disabled', () => {
    const world = createMockWorld()
    world.scratchpad.eventsDisabled = true
    world.totalTime = 1000
    EventSystem.update(world, 1)
    expect(world.scratchpad.nextEventAt).toBeUndefined()
  })

  it('meteor damages only creatures in its radius', () => {
    setRandomFn(() => 0)
    const near = createMockCreature({ id: 'near', x: 10, y: 10, health: 300 })
    const far = createMockCreature({ id: 'far', x: 2000, y: 1000, health: 300 })
    const world = createMockWorld({ creatures: [near, far] })

    applyPending(world, 'METEOR')

    expect(near.health).toBe(150)
    expect(far.health).toBe(300)
    expect(world.visualEffects).toHaveLength(1)
  })

  it('plague ticks damage on victims and expires', () => {
    setRandomFn(() => 0)
    const victim = createMockCreature({ health: 100 })
    const world = createMockWorld({ creatures: [victim] })

    applyPending(world, 'PLAGUE')
    expect(world.scratchpad.plagueVictims).toHaveLength(1)
    expect(world.scratchpad.activeEvent?.type).toBe('PLAGUE')

    world.totalTime = 2
    EventSystem.update(world, 1)
    expect(victim.health).toBeLessThan(100)

    world.totalTime = 14
    EventSystem.update(world, 1 / 60)
    expect(world.scratchpad.activeEvent).toBeUndefined()
    expect(world.scratchpad.plagueVictims).toBeUndefined()
  })

  it('bloom adds a bounded batch of plants', () => {
    setRandomFn(() => 0)
    const world = createMockWorld()
    applyPending(world, 'BLOOM')
    expect(world.plants).toHaveLength(30)
  })

  it('bloom never pushes the ecosystem over the plant cap', () => {
    setRandomFn(() => 0)
    const world = createMockWorld()
    const cap = getPlantCap(world.worldWidth, world.worldHeight)
    world.plants = Array.from({ length: cap - 5 }, (_, i) => createMockPlant({ id: `p${i}` }))

    applyPending(world, 'BLOOM')

    expect(world.plants.filter(p => p.type === 'PLANT')).toHaveLength(cap)
  })

  it('migration queues immigrants unless immigration is disabled', () => {
    setRandomFn(() => 0)
    const world = createMockWorld()
    applyPending(world, 'MIGRATION')
    expect(world.scratchpad.pendingImmigrations!.length).toBeGreaterThan(0)

    const blocked = createMockWorld()
    blocked.scratchpad.immigrationDisabled = true
    applyPending(blocked, 'MIGRATION')
    expect(blocked.scratchpad.pendingImmigrations ?? []).toEqual([])
  })

  it('cold snap drains hunger for its duration', () => {
    setRandomFn(() => 0)
    const creature = createMockCreature({ hunger: 80 })
    const world = createMockWorld({ creatures: [creature] })

    applyPending(world, 'COLD_SNAP')
    expect(world.scratchpad.activeEvent?.type).toBe('COLD_SNAP')

    world.totalTime = 2
    EventSystem.update(world, 1)
    expect(creature.hunger).toBeCloseTo(79.5, 5)

    world.totalTime = 32
    EventSystem.update(world, 1 / 60)
    expect(world.scratchpad.activeEvent).toBeUndefined()
  })
})
