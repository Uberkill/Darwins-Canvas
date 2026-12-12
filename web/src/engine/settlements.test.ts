import { beforeEach, describe, expect, it } from 'vitest'
import {
  canWork, clanNest, findLandNear, GATHER_TIME, HAUL_TIME, moveBabyToNest,
  NEST_BUILD_TIME, NEST_WOOD_COST, nearestPlant, tickSettlements, updateWork,
} from './settlements'
import { createClan } from './clans'
import { createMockCreature, createMockPlant, createMockWorld } from '../test/factories'
import type { Clan, Creature, WorldState } from '../types'

interface Setup {
  world: WorldState
  clan: Clan
  a: Creature
  b: Creature
}

function setup(): Setup {
  const world = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
  world.clans = []
  world.structures = []
  world.plants = []
  world.journal = []
  world.scratchpad.workOrders = new Map()

  const clan = createClan(world)
  const a = createMockCreature({ clanId: clan.id, x: 500, y: 500 })
  const b = createMockCreature({ clanId: clan.id, x: 520, y: 500 })
  world.creatures = [a, b]
  return { world, clan, a, b }
}

describe('settlements', () => {
  let s: Setup

  beforeEach(() => {
    s = setup()
  })

  it('stakes out a nest blueprint for a clan of two', () => {
    tickSettlements(s.world)

    expect(s.world.structures).toHaveLength(1)
    const site = s.world.structures![0]
    expect(site).toMatchObject({ type: 'NEST', clanId: s.clan.id, progress: 0, wood: 0 })
  })

  it('does not stake out a site for a lone creature', () => {
    s.world.creatures = [s.a]
    tickSettlements(s.world)
    expect(s.world.structures).toHaveLength(0)
  })

  it('assigns gathering orders when plants exist', () => {
    s.world.plants = [createMockPlant({ x: 500, y: 520 })]
    tickSettlements(s.world)

    const order = s.world.scratchpad.workOrders!.get(s.a.id)!
    expect(order.phase).toBe('GATHER')
    expect(order.gatherX).toBe(500)
    expect(order.gatherY).toBe(520)
  })

  it('assigns no order without a wood source', () => {
    tickSettlements(s.world)
    expect(s.world.scratchpad.workOrders!.size).toBe(0)
  })

  it('gathers, hauls and builds a nest end to end', () => {
    s.world.plants = Array.from({ length: NEST_WOOD_COST + 1 }, (_, i) =>
      createMockPlant({ x: 500 + i, y: 510 }))
    tickSettlements(s.world)
    s.world.scratchpad.workOrders!.delete(s.b.id) // one worker keeps the math readable
    const site = s.world.structures![0]
    const worker = s.a

    for (let wood = 0; wood < NEST_WOOD_COST; wood++) {
      worker.x = 500
      worker.y = 505
      updateWork(s.world, GATHER_TIME) // chop
      expect(s.world.scratchpad.workOrders!.get(worker.id)!.phase).toBe('HAUL')

      worker.x = site.x
      worker.y = site.y
      updateWork(s.world, HAUL_TIME) // deliver
    }

    expect(site.wood).toBe(NEST_WOOD_COST)
    expect(s.world.scratchpad.workOrders!.get(worker.id)!.phase).toBe('BUILD')

    worker.x = site.x
    worker.y = site.y
    updateWork(s.world, NEST_BUILD_TIME)

    expect(site.progress).toBe(1)
    expect(site.builtAt).toBe(s.world.totalTime)
    expect(s.world.journal!.some((entry) => entry.textKey === 'nestBuilt')).toBe(true)
    expect(s.world.scratchpad.workOrders!.has(worker.id)).toBe(false)
  })

  it('steers a worker toward its target when out of reach', () => {
    s.world.plants = [createMockPlant({ x: 500, y: 520 })]
    tickSettlements(s.world)
    const worker = s.a
    worker.x = 400
    worker.y = 400
    worker.direction = { vx: 0, vy: 0 }

    updateWork(s.world, 1 / 60)

    expect(worker.direction.vx).toBeGreaterThan(0)
    expect(worker.direction.vy).toBeGreaterThan(0)
  })

  it('does not steer a worker that is in water', () => {
    s.world.plants = [createMockPlant({ x: 500, y: 520 })]
    s.world.scratchpad.terrain = new Uint8Array(20 * 10) // all water
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    tickSettlements(s.world)
    const worker = s.a
    worker.x = 400
    worker.y = 400
    worker.direction = { vx: 0, vy: 0 }

    updateWork(s.world, 1 / 60)

    expect(worker.direction).toEqual({ vx: 0, vy: 0 })
  })

  it('keeps one nest per clan', () => {
    s.world.structures = [{
      id: 'nest', type: 'NEST', x: 500, y: 500, clanId: s.clan.id,
      health: 100, maxHealth: 100, progress: 1, wood: NEST_WOOD_COST,
    }]
    tickSettlements(s.world)
    expect(s.world.structures).toHaveLength(1)
  })

  it('filters who can work', () => {
    expect(canWork(createMockCreature())).toBe(true)
    expect(canWork(createMockCreature({ hunger: 10 }))).toBe(false)
    expect(canWork(createMockCreature({ behavior: 'FLEEING' }))).toBe(false)
    expect(canWork(createMockCreature({ behavior: 'SLEEPING' }))).toBe(false)
    expect(canWork(createMockCreature({ behavior: 'COURTING' }))).toBe(false)
    expect(canWork(createMockCreature({ health: 0 }))).toBe(false)
  })

  it('finds a dry spot near a watery centre', () => {
    s.world.scratchpad.terrain = new Uint8Array(20 * 10) // all water
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    s.world.scratchpad.terrain[5 * 20 + 5] = 2 // one grass cell

    const point = findLandNear(s.world, 500, 500)

    expect(point).toEqual({ x: 500, y: 500 })
  })

  it('returns null when no land is found', () => {
    s.world.scratchpad.terrain = new Uint8Array(20 * 10) // the whole world is water
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    expect(findLandNear(s.world, 500, 500)).toBeNull()
  })

  it('prefers plants over meat as lumber', () => {
    s.world.plants = [createMockPlant({ x: 10, y: 10, type: 'MEAT' }), createMockPlant({ x: 900, y: 900 })]
    expect(nearestPlant(s.world, 0, 0)).toEqual({ x: 900, y: 900 })
    s.world.plants = []
    expect(nearestPlant(s.world, 0, 0)).toBeUndefined()
  })

  it('moves a newborn to its clan nest', () => {
    s.world.structures = [{
      id: 'nest', type: 'NEST', x: 1000, y: 500, clanId: s.clan.id,
      health: 100, maxHealth: 100, progress: 1, wood: NEST_WOOD_COST,
    }]
    expect(clanNest(s.world, s.clan.id)).toBeDefined()
    const parent = createMockCreature({ clanId: s.clan.id, x: 1100, y: 500 })
    const baby = createMockCreature({ clanId: s.clan.id, x: 0, y: 0 })

    moveBabyToNest(s.world, parent, baby)

    expect(baby.x).toBe(1030)
    expect(baby.y).toBe(500)
  })

  it('leaves a newborn alone without a nest', () => {
    const baby = createMockCreature({ clanId: s.clan.id, x: 5, y: 5 })
    moveBabyToNest(s.world, createMockCreature({ clanId: s.clan.id }), baby)
    expect(baby.x).toBe(5)
  })
})
