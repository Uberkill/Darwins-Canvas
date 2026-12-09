import { describe, it, expect } from 'vitest'
import { applyMode, pickMode, resolveMode, wantsToSleep } from './creatureState'
import { createMockWorld, createMockCreature } from '../../test/factories'
import type { PerceptionResult } from './perception'

const perception = (targetType: PerceptionResult['targetType']): PerceptionResult => ({
  targetType, targetX: 0, targetY: 0, targetId: targetType ? 'x' : null, targetRef: null,
})

describe('creatureState', () => {
  it('prioritises fear over everything', () => {
    const world = createMockWorld()
    const c = createMockCreature({ hunger: 100, health: 100 })
    expect(pickMode(c, world, perception('FLEE'), { drowning: false })).toBe('FLEE')
    expect(pickMode(c, world, perception('HUNTS_PLANT'), { drowning: true })).toBe('FLEE')
  })

  it('courts before foraging', () => {
    const c = createMockCreature()
    c.courtshipTimer = 2
    expect(pickMode(c, createMockWorld(), perception('HUNTS_PLANT'))).toBe('COURT')
  })

  it('sleeps at night when well fed', () => {
    const world = createMockWorld()
    world.timeOfDay = 0.8 // night
    const c = createMockCreature({ diet: 'HERBIVORE', hunger: 90, health: 100 })
    expect(wantsToSleep(c, world.timeOfDay)).toBe(true)
    expect(pickMode(c, world, null)).toBe('SLEEP')
  })

  it('does not sleep while caring for a baby', () => {
    const world = createMockWorld()
    world.timeOfDay = 0.8
    const c = createMockCreature({ diet: 'HERBIVORE', hunger: 90, health: 100 })
    c.careTimer = 10
    expect(pickMode(c, world, null)).toBe('WANDER')
  })

  it('keeps a sticky mode through hysteresis until the dwell time passes', () => {
    const world = createMockWorld()
    const c = createMockCreature()
    c.mode = 'FORAGE'
    c.modeSince = 10

    world.totalTime = 10.5
    expect(resolveMode(c, world, null)).toBe('FORAGE') // candidate WANDER, held
    world.totalTime = 12
    expect(resolveMode(c, world, null)).toBe('WANDER')
  })

  it('never holds back fear in hysteresis', () => {
    const world = createMockWorld()
    const c = createMockCreature()
    c.mode = 'FORAGE'
    c.modeSince = 10
    world.totalTime = 10.2
    expect(resolveMode(c, world, perception('FLEE'))).toBe('FLEE')
  })

  it('maps modes to behavior and intent', () => {
    const world = createMockWorld()
    const c = createMockCreature()
    applyMode(c, world, 'SLEEP', null)
    expect(c.behavior).toBe('SLEEPING')
    expect(c.intent).toBe('Sleeping...')

    applyMode(c, world, 'WANDER', null, { herdSize: 5 })
    expect(c.behavior).toBe('WANDERING')
    expect(c.intent).toBe('Following the herd')
  })

  it('overlays joy and grief on the base mood', () => {
    const world = createMockWorld()
    const c = createMockCreature()
    c.eatingTimer = 1
    applyMode(c, world, 'WANDER', null)
    expect(c.mood).toBe('JOY')

    c.griefTimer = 5
    applyMode(c, world, 'WANDER', null)
    expect(c.mood).toBe('GRIEF')
    expect(c.intent).toBe('I miss my partner...')
  })

  it('cares for a nearby baby when idle', () => {
    const world = createMockWorld()
    const parent = createMockCreature()
    const baby = createMockCreature({ id: 'baby', x: parent.x + 50 })
    world.creatures = [parent, baby]
    parent.careTimer = 10
    parent.careTargetId = 'baby'

    const p = perception(null)
    expect(pickMode(parent, world, p)).toBe('CARE')
    applyMode(parent, world, 'CARE', p)
    expect(p.targetType).toBe('CARE')
    expect(p.targetId).toBe('baby')
  })
})
