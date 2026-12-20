import { beforeEach, describe, expect, it } from 'vitest'
import {
  blessSettlement, BLESSING_COST, BLESSING_HEAL, BLESSING_PLANTS, BUILD_ORDER, canWork,
  CARRY_CAPACITY, carryCapacity, clanNest, creditClanDevotion, creditFaith, creditFear,
  DEVOTION_BLESSING, DEVOTION_MAX, DEVOTION_OFFERING, DEVOTION_SHRINE, DEVOTION_SMITE, DEVOTION_HEAL,
  FARM_INTERVAL, findLandNear, GATHER_TIME,
  GRANARY_INTERVAL, GRANARY_MEAL, HAUL_TIME, HEAL_FAITH, HUT_HUNGER_PER_SECOND, isInsideWall,
  moveBabyToNest, nearestPlant, nextStageNeeds, plantWoodYield, RAID_DAMAGE_PER_RAIDER, settlementStage,
  SHRINE_FAITH, SHRINE_FAITH_BONUS, SHRINE_HEAL, SHRINE_INTERVAL, STONE_PER_ROCK_CELL,
  STRUCTURE_DEFS, STRUCTURE_REGEN, tickSettlements, updateWork,
} from './settlements'
import { FEAR_PER_SMITE } from './devotion'
import { SKILL_XP } from './skills'
import { createClan } from './clans'
import { getRelation, RELATION_RAID } from './relations'
import { createMockCreature, createMockPlant, createMockWorld } from '../test/factories'
import type { Clan, Creature, Structure, WorldState } from '../types'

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

function structure(over: Partial<Structure> = {}): Structure {
  return {
    id: 's1', type: 'NEST', x: 500, y: 500, clanId: 'clan-a',
    health: 100, maxHealth: 100, progress: 1, wood: 4,
    ...over,
  }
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

  it('journals a clan reaching a new settlement stage, once', () => {
    s.world.structures = [structure({ clanId: s.clan.id })]
    tickSettlements(s.world) // first sight is recorded silently
    expect(s.world.journal?.filter((entry) => entry.textKey === 'clanStageUp')).toHaveLength(0)

    s.world.structures.push(structure({ id: 'farm', type: 'FARM', clanId: s.clan.id }))
    tickSettlements(s.world)
    const announced = s.world.journal?.filter((entry) => entry.textKey === 'clanStageUp') ?? []
    expect(announced).toHaveLength(1)
    expect(announced[0].data).toEqual({ clan: s.clan.name, stage: 'Settlement' })

    // The same stage on the next tick is not news again.
    tickSettlements(s.world)
    expect(s.world.journal?.filter((entry) => entry.textKey === 'clanStageUp')).toHaveLength(1)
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

  it('gathers a full load, hauls it and builds a nest end to end', () => {
    const def = STRUCTURE_DEFS.NEST
    s.world.plants = Array.from({ length: def.woodCost }, (_, i) =>
      createMockPlant({ x: 500 + i, y: 510 }))
    tickSettlements(s.world)
    s.world.scratchpad.workOrders!.delete(s.b.id) // one worker keeps the math readable
    const site = s.world.structures![0]
    const worker = s.a
    const order = s.world.scratchpad.workOrders!.get(worker.id)!

    // MEDIUM carries 3, a mature plant yields 2: the second chop fills the load.
    worker.x = order.gatherX
    worker.y = order.gatherY
    updateWork(s.world, GATHER_TIME)
    expect(order.carried).toBe(2)
    expect(order.phase).toBe('GATHER')

    worker.x = order.gatherX
    worker.y = order.gatherY
    updateWork(s.world, GATHER_TIME)
    expect(order.carried).toBe(4)
    expect(order.phase).toBe('HAUL')

    worker.x = site.x
    worker.y = site.y
    updateWork(s.world, HAUL_TIME)

    expect(site.wood).toBe(def.woodCost)
    expect(order.phase).toBe('BUILD')

    updateWork(s.world, def.buildTime)

    expect(site.progress).toBe(1)
    expect(site.builtAt).toBe(s.world.totalTime)
    expect(s.world.journal!.some((entry) => entry.textKey === 'structureBuilt')).toBe(true)
    expect(s.world.scratchpad.workOrders!.has(worker.id)).toBe(false)
    expect(worker.skills?.BUILDER).toBe(SKILL_XP.BUILD)
    expect(worker.skills?.FORAGER).toBeGreaterThan(0)
  })

  it('scales carry capacity with creature size', () => {
    expect(CARRY_CAPACITY).toEqual({ SMALL: 1, MEDIUM: 3, LARGE: 8 })
    expect(carryCapacity(createMockCreature({ size: 'SMALL' }))).toBe(1)
    expect(carryCapacity(createMockCreature({ size: 'MEDIUM' }))).toBe(3)
    expect(carryCapacity(createMockCreature({ size: 'LARGE' }))).toBe(8)
  })

  it('yields more lumber from a mature plant', () => {
    expect(plantWoodYield(createMockPlant({ growthStage: 0.4 }))).toBe(1)
    expect(plantWoodYield(createMockPlant({ growthStage: 1 }))).toBe(2)
  })

  it('lets a large worker bank the surplus at its nest', () => {
    s.world.structures = [
      structure({ id: 'nest', type: 'NEST', clanId: s.clan.id, x: 500, y: 500 }),
      structure({ id: 'farm', type: 'FARM', clanId: s.clan.id, x: 600, y: 500, progress: 0, wood: 0 }),
    ]
    s.world.plants = Array.from({ length: 6 }, (_, i) => createMockPlant({ x: 500 + i, y: 510 }))
    const worker = s.a
    worker.size = 'LARGE'

    tickSettlements(s.world)
    s.world.scratchpad.workOrders!.delete(s.b.id)
    const order = s.world.scratchpad.workOrders!.get(worker.id)!

    for (let i = 0; i < 4; i++) {
      worker.x = order.gatherX
      worker.y = order.gatherY
      updateWork(s.world, GATHER_TIME)
    }

    expect(order.carried).toBe(8)
    expect(order.phase).toBe('HAUL')

    worker.x = 600
    worker.y = 500
    updateWork(s.world, HAUL_TIME)

    expect(s.world.structures!.find((entry) => entry.id === 'farm')!.wood).toBe(STRUCTURE_DEFS.FARM.woodCost)
    expect(s.clan.stockpile).toEqual({ wood: 2, stone: 0 })
  })

  it('loads from the nest stores before harvesting', () => {
    s.world.structures = [
      structure({ id: 'nest', type: 'NEST', clanId: s.clan.id, x: 500, y: 500 }),
      structure({ id: 'hut', type: 'HUT', clanId: s.clan.id, x: 600, y: 500, progress: 0, wood: 0, stone: 0 }),
    ]
    s.clan.stockpile = { wood: 5, stone: 0 }
    s.world.plants = []

    tickSettlements(s.world)
    s.world.scratchpad.workOrders!.delete(s.b.id)
    const order = s.world.scratchpad.workOrders!.get(s.a.id)!

    expect(order.fromStockpile).toBe(true)
    expect(order.gatherX).toBe(500)
    expect(order.gatherY).toBe(500)

    s.a.x = 500
    s.a.y = 500
    updateWork(s.world, GATHER_TIME)
    expect(order.carried).toBe(3)
    expect(s.clan.stockpile!.wood).toBe(2)

    s.a.x = 600
    s.a.y = 500
    updateWork(s.world, HAUL_TIME)
    expect(s.world.structures!.find((entry) => entry.id === 'hut')!.wood).toBe(3)
  })

  it('moves down the build order as structures finish', () => {
    s.world.structures = [structure({ clanId: s.clan.id })]
    tickSettlements(s.world)

    expect(s.world.structures!.some((entry) => entry.type === 'FARM' && entry.progress === 0)).toBe(true)
  })

  it('stops when the whole settlement is built', () => {
    s.world.structures = BUILD_ORDER.map((type, i) => structure({ id: `s${i}`, type, clanId: s.clan.id }))
    tickSettlements(s.world)

    expect(s.world.structures!.every((entry) => entry.progress === 1)).toBe(true)
    expect(s.world.structures).toHaveLength(BUILD_ORDER.length)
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

  it('grows food at a finished farm, once per interval', () => {
    s.world.totalTime = 6
    s.world.structures = [structure({ type: 'FARM', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.world.plants = []

    tickSettlements(s.world)
    tickSettlements(s.world)

    expect(s.world.plants).toHaveLength(1)
    expect(s.world.plants[0].type).toBe('PLANT')
  })

  it('does not overfill the plant cap from a farm', () => {
    s.world.structures = [structure({ type: 'FARM', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.world.plants = Array.from({ length: 500 }, () => createMockPlant())

    tickSettlements(s.world)

    expect(s.world.plants).toHaveLength(500)
  })

  it('shelters and feeds members near a hut', () => {
    s.world.structures = [structure({ type: 'HUT', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.a.hunger = 50
    s.b.hunger = 50
    s.b.x = s.a.x + 1000 // out of the hut radius

    tickSettlements(s.world)

    expect(s.a.hunger).toBeCloseTo(50 + HUT_HUNGER_PER_SECOND)
    expect(s.b.hunger).toBe(50)
  })

  it('lets a granary feed one starving member per interval', () => {
    s.world.totalTime = GRANARY_INTERVAL
    s.world.structures = [structure({ type: 'GRANARY', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.a.hunger = 5
    s.b.hunger = 5

    tickSettlements(s.world)

    expect(s.a.hunger).toBeCloseTo(5 + GRANARY_MEAL)
    expect(s.b.hunger).toBe(5)
  })

  it('mines stone from rock and delivers it', () => {
    s.world.scratchpad.terrain = new Uint8Array(20 * 10).fill(1) // all dirt
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    s.world.scratchpad.terrain[5 * 20 + 5] = 3 // one rock cell at (550, 550)
    s.world.structures = [structure({
      type: 'HUT', clanId: s.clan.id, x: 500, y: 500, progress: 0,
      wood: STRUCTURE_DEFS.HUT.woodCost, stone: 0,
    })]
    tickSettlements(s.world)
    const worker = s.a
    const order = s.world.scratchpad.workOrders!.get(worker.id)!
    expect(order.resource).toBe('STONE')

    worker.x = order.gatherX
    worker.y = order.gatherY
    updateWork(s.world, GATHER_TIME)
    expect(s.world.scratchpad.terrain![5 * 20 + 5]).toBe(1) // mined out
    expect(order.phase).toBe('HAUL')

    worker.x = 500
    worker.y = 500
    updateWork(s.world, HAUL_TIME)
    expect(s.world.structures![0].stone).toBe(STONE_PER_ROCK_CELL)
    expect(worker.skills?.MINER).toBe(SKILL_XP.MINE)
  })

  it('lets a skilled miner read more stone from a cell', () => {
    s.world.scratchpad.terrain = new Uint8Array(20 * 10).fill(1)
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    s.world.scratchpad.terrain[5 * 20 + 5] = 3
    s.world.structures = [structure({
      type: 'HUT', clanId: s.clan.id, progress: 0, wood: STRUCTURE_DEFS.HUT.woodCost, stone: 0,
    })]
    s.a.skills = { MINER: 20 } // level 2 -> +1 stone
    tickSettlements(s.world)
    const worker = s.a
    const order = s.world.scratchpad.workOrders!.get(worker.id)!

    worker.x = order.gatherX
    worker.y = order.gatherY
    updateWork(s.world, GATHER_TIME)

    expect(order.carried).toBe(STONE_PER_ROCK_CELL + 1)
  })

  it('marks clan members inside a finished wall as sheltered', () => {
    s.b.x = s.a.x + 400
    s.world.structures = [
      structure({ id: 'wall', type: 'WALL', clanId: s.clan.id, x: s.a.x + 50, y: s.a.y }),
      structure({ id: 'ruin', type: 'WALL', clanId: s.clan.id, x: s.b.x + 50, y: s.b.y, progress: 0.5 }),
    ]

    tickSettlements(s.world)

    expect(s.world.scratchpad.shelteredIds?.has(s.a.id)).toBe(true)
    expect(s.world.scratchpad.shelteredIds?.has(s.b.id)).toBe(false)

    const finishedWalls = s.world.structures!.filter((entry) => entry.progress >= 1)
    expect(isInsideWall(finishedWalls, s.a.x, s.a.y)).toBe(true)
    expect(isInsideWall(finishedWalls, s.b.x, s.b.y)).toBe(false)
  })

  it('lets a shrine bank faith and mend nearby members', () => {
    s.world.totalTime = SHRINE_INTERVAL
    s.world.structures = [structure({ type: 'SHRINE', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.a.health = 50
    s.b.health = 50
    s.b.x = s.a.x + 1000

    tickSettlements(s.world)
    tickSettlements(s.world) // the interval guard: no second offering yet

    expect(s.world.devotion.faith).toBe(SHRINE_FAITH)
    expect(s.a.health).toBe(50 + SHRINE_HEAL)
    expect(s.b.health).toBe(50)
  })

  it('lets hungry predators damage a structure, and regrows it when they leave', () => {
    s.world.structures = [structure({ clanId: s.clan.id, health: 100, maxHealth: 100 })]
    const raider = createMockCreature({ diet: 'CARNIVORE', x: 520, y: 500, hunger: 50, clanId: 'clan-b' })
    s.world.creatures = [s.a, s.b, raider]

    tickSettlements(s.world)
    expect(s.world.structures![0].health).toBe(100 - RAID_DAMAGE_PER_RAIDER)
    expect(getRelation(s.world, s.clan.id, 'clan-b')).toBe(RELATION_RAID)

    raider.x = 5000
    tickSettlements(s.world)
    expect(s.world.structures![0].health).toBe(100 - RAID_DAMAGE_PER_RAIDER + STRUCTURE_REGEN)
  })

  it('blocks raids on structures sheltered by a wall', () => {
    s.world.structures = [
      structure({ id: 'nest', clanId: s.clan.id, x: 500, y: 500, health: 100, maxHealth: 100 }),
      structure({ id: 'wall', type: 'WALL', clanId: s.clan.id, x: 520, y: 500, health: 300, maxHealth: 300 }),
    ]
    s.world.creatures = [s.a, s.b, createMockCreature({ diet: 'CARNIVORE', x: 520, y: 520, hunger: 50 })]

    tickSettlements(s.world)

    expect(s.world.structures!.find((entry) => entry.id === 'nest')!.health).toBe(100)
    // The wall is the shelter, not sheltered itself.
    expect(s.world.structures!.find((entry) => entry.id === 'wall')!.health).toBe(300 - RAID_DAMAGE_PER_RAIDER)
  })

  it('ignores sated predators and the clan\'s own carnivores', () => {
    s.world.structures = [structure({ clanId: s.clan.id, health: 100, maxHealth: 100 })]
    s.world.creatures = [
      createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 95 }),
      createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 50, clanId: s.clan.id }),
    ]

    tickSettlements(s.world)

    expect(s.world.structures![0].health).toBe(100)
  })

  it('destroys a structure when raiders finish it off', () => {
    s.world.structures = [
      structure({ id: 'hut', type: 'HUT', clanId: s.clan.id, health: 2, maxHealth: 100 }),
    ]
    s.world.creatures = [s.a, s.b, createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 50 })]

    tickSettlements(s.world)

    expect(s.world.scratchpad.deletedStructureIds.has('hut')).toBe(true)
    expect(s.world.structures!.find((entry) => entry.id === 'hut')!.health).toBe(0)
    expect(s.world.journal!.some((entry) => entry.textKey === 'structureLost')).toBe(true)
  })

  it('sends the most skilled worker to the job first', () => {
    s.world.structures = [structure({ id: 'nest', clanId: s.clan.id })]
    s.world.plants = Array.from({ length: 8 }, (_, i) => createMockPlant({ x: 500 + i, y: 520 }))
    const extras = Array.from({ length: 2 }, (_, i) =>
      createMockCreature({ id: `w${i}`, clanId: s.clan.id, x: 500 + i, y: 500 }))
    // Last in array order, first by skill: the four-worker cap must include it.
    const skilled = createMockCreature({ id: 'skilled', clanId: s.clan.id, x: 490, y: 500, skills: { FORAGER: 20 } })
    s.world.creatures = [s.a, s.b, ...extras, skilled]

    tickSettlements(s.world)

    expect(s.world.scratchpad.workOrders!.has('skilled')).toBe(true)
  })

  it('lets a farmer speed the farm and learn from it', () => {
    s.world.totalTime = FARM_INTERVAL / 2
    const farmer = createMockCreature({ clanId: s.clan.id, x: s.a.x, y: s.a.y, skills: { FARMER: 50 } })
    s.world.creatures = [s.a, s.b, farmer]
    s.world.structures = [structure({ type: 'FARM', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.world.plants = []

    tickSettlements(s.world)
    expect(s.world.plants).toHaveLength(0) // 6s / 1.75 = 3.43s > 3s

    s.world.totalTime = 4
    tickSettlements(s.world)

    expect(s.world.plants).toHaveLength(1)
    expect(farmer.skills!.FARMER).toBeGreaterThan(50)
  })

  it('lets Divine Harvest double the farm', () => {
    s.world.totalTime = FARM_INTERVAL / 2
    s.world.structures = [structure({ type: 'FARM', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.world.powers = ['divine-harvest']
    s.world.plants = []

    tickSettlements(s.world)

    expect(s.world.plants).toHaveLength(1)
  })

  it('lets a healer feed more from a granary', () => {
    s.world.totalTime = GRANARY_INTERVAL
    const healer = createMockCreature({ clanId: s.clan.id, x: s.a.x, y: s.a.y, skills: { HEALER: 20 } })
    s.world.creatures = [s.a, s.b, healer]
    s.world.structures = [structure({ type: 'GRANARY', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.a.hunger = 5

    tickSettlements(s.world)

    expect(s.a.hunger).toBeCloseTo(5 + GRANARY_MEAL + 10)
  })

  it('lets a shaman deepen a shrine offering', () => {
    s.world.totalTime = SHRINE_INTERVAL
    const shaman = createMockCreature({ clanId: s.clan.id, x: s.a.x, y: s.a.y, skills: { SHAMAN: 40 } })
    s.world.creatures = [s.a, s.b, shaman]
    s.world.structures = [structure({ type: 'SHRINE', clanId: s.clan.id, x: s.a.x, y: s.a.y })]
    s.a.health = 50

    tickSettlements(s.world)

    expect(s.world.devotion.faith).toBe(SHRINE_FAITH + 2)
    expect(s.a.health).toBe(50 + SHRINE_HEAL + 8)
    expect(shaman.skills!.SHAMAN).toBeGreaterThan(40)
  })

  it('lets Kind Hands deepen a blessing', () => {
    s.world.structures = [structure({ clanId: s.clan.id, x: 500, y: 500 })]
    s.world.devotion.faith = BLESSING_COST
    s.world.powers = ['kind-hands']
    s.a.health = 40

    blessSettlement(s.world, s.clan.id)

    expect(s.a.health).toBe(40 + BLESSING_HEAL * 1.5)
  })

  it('lets Deep Roots add a faith to each offering', () => {
    s.world.totalTime = SHRINE_INTERVAL
    s.world.structures = [structure({ type: 'SHRINE', clanId: s.clan.id })]
    s.world.powers = ['deep-roots']

    tickSettlements(s.world)

    expect(s.world.devotion.faith).toBe(SHRINE_FAITH + 1)
  })

  it('credits faith for a kindness, amplified by shrines', () => {
    expect(creditFaith(s.world, s.a)).toBe(HEAL_FAITH)
    expect(s.world.devotion.faith).toBe(HEAL_FAITH)
    expect(s.clan.devotion).toBe(DEVOTION_HEAL)

    s.world.structures = [structure({ type: 'SHRINE', clanId: s.clan.id })]
    expect(creditFaith(s.world, s.a)).toBe(HEAL_FAITH + SHRINE_FAITH_BONUS)
    expect(s.world.devotion.faith).toBe(HEAL_FAITH * 2 + SHRINE_FAITH_BONUS)
    expect(s.clan.devotion).toBe(DEVOTION_HEAL * 2)
  })

  it('turns a smite into fear and shaken devotion', () => {
    s.clan.devotion = 50

    creditFear(s.world, s.a)

    expect(s.world.devotion.fear).toBe(FEAR_PER_SMITE)
    expect(s.clan.devotion).toBe(50 + DEVOTION_SMITE)
  })

  it('clamps a clan\'s devotion to its meter', () => {
    s.clan.devotion = 95
    creditClanDevotion(s.world, s.clan.id, 20)
    expect(s.clan.devotion).toBe(DEVOTION_MAX)

    creditClanDevotion(s.world, s.clan.id, -500)
    expect(s.clan.devotion).toBe(0)
  })

  it('lets a shrine offer stock for extra faith and devotion', () => {
    s.world.totalTime = SHRINE_INTERVAL
    s.world.structures = [structure({ type: 'SHRINE', clanId: s.clan.id })]
    s.clan.stockpile = { wood: 2, stone: 1 }

    tickSettlements(s.world)

    expect(s.clan.stockpile).toEqual({ wood: 1, stone: 1 })
    expect(s.clan.devotion).toBe(DEVOTION_SHRINE + DEVOTION_OFFERING)
    expect(s.world.devotion.faith).toBe(SHRINE_FAITH + 1)
  })

  it('credits the base faith without a clan to amplify it', () => {
    expect(creditFaith(s.world, createMockCreature())).toBe(HEAL_FAITH)
    expect(s.world.devotion.faith).toBe(HEAL_FAITH)
  })

  it('refuses to bless without a nest or enough faith', () => {
    expect(blessSettlement(s.world, s.clan.id)).toBe(false)

    s.world.structures = [structure({ clanId: s.clan.id })]
    s.world.devotion.faith = BLESSING_COST - 1
    expect(blessSettlement(s.world, s.clan.id)).toBe(false)
  })

  it('spends faith to mend members and seed food around the nest', () => {
    s.world.structures = [structure({ clanId: s.clan.id, x: 500, y: 500 })]
    s.world.devotion.faith = BLESSING_COST + 5
    s.a.health = 40
    s.b.health = 40
    s.b.x = 2000
    s.world.plants = []

    expect(blessSettlement(s.world, s.clan.id)).toBe(true)

    expect(s.world.devotion.faith).toBe(5)
    expect(s.clan.devotion).toBe(DEVOTION_BLESSING)
    expect(s.a.health).toBe(40 + BLESSING_HEAL)
    expect(s.b.health).toBe(40 + BLESSING_HEAL)
    expect(s.world.plants).toHaveLength(BLESSING_PLANTS)
    expect(s.world.journal!.some((entry) => entry.textKey === 'blessing')).toBe(true)
  })

  it('lets a finished mine deliver stone to an open site', () => {
    s.world.totalTime = 8
    s.world.scratchpad.terrain = new Uint8Array(20 * 10).fill(1)
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    s.world.scratchpad.terrain[5 * 20 + 5] = 3
    s.world.structures = [
      structure({ id: 'mine', type: 'MINE', clanId: s.clan.id, x: 500, y: 500, progress: 1 }),
      structure({ id: 'site', type: 'GRANARY', clanId: s.clan.id, x: 600, y: 500, progress: 0, stone: 0 }),
    ]

    tickSettlements(s.world)

    expect(s.world.scratchpad.terrain![5 * 20 + 5]).toBe(1)
    expect(s.world.structures!.find((entry) => entry.id === 'site')!.stone).toBe(STONE_PER_ROCK_CELL)
  })

  it('places a mine beside its stone', () => {
    s.world.scratchpad.terrain = new Uint8Array(20 * 10).fill(1)
    s.world.scratchpad.terrainWidth = 20
    s.world.scratchpad.terrainHeight = 10
    s.world.scratchpad.terrain[5 * 20 + 15] = 3 // rock at (1550, 550)
    s.world.structures = [
      structure({ id: 'nest', type: 'NEST', clanId: s.clan.id }),
      structure({ id: 'farm', type: 'FARM', clanId: s.clan.id }),
    ]

    tickSettlements(s.world)

    const mine = s.world.structures!.find((entry) => entry.type === 'MINE')!
    expect(Math.hypot(mine.x - 1550, mine.y - 550)).toBeLessThan(150)
  })

  it('scales workers with the settlement and keeps only assigned ones', () => {
    s.world.structures = [
      structure({ id: 'nest', clanId: s.clan.id }),
      structure({ id: 'farm', type: 'FARM', clanId: s.clan.id, progress: 0, wood: 0 }),
    ]
    s.world.plants = Array.from({ length: 12 }, (_, i) => createMockPlant({ x: 500 + i, y: 520 }))
    const extra = Array.from({ length: 6 }, (_, i) =>
      createMockCreature({ id: `w${i}`, clanId: s.clan.id, x: 500 + i, y: 500 }))
    s.world.creatures = [s.a, s.b, ...extra]
    s.world.scratchpad.workOrders = new Map([['w5', {
      structureId: 'farm', phase: 'GATHER', resource: 'WOOD',
      gatherX: 500, gatherY: 520, timer: 0, carried: 0, fromStockpile: false,
    }]])

    tickSettlements(s.world)

    // Three base workers plus one finished structure = four; w5 is beyond it.
    expect(s.world.scratchpad.workOrders!.has('w5')).toBe(false)
    expect(s.world.scratchpad.workOrders!.size).toBe(4)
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
    s.world.structures = [structure({ clanId: s.clan.id, x: 1000, y: 500 })]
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

describe('settlementStage', () => {
  it('derives the stage from finished structures', () => {
    expect(settlementStage([])).toEqual({ level: 0, label: 'Wanderers' })
    expect(settlementStage([structure()])).toEqual({ level: 1, label: 'Camp' })
    expect(settlementStage([structure(), structure({ type: 'FARM' })])).toEqual({ level: 2, label: 'Settlement' })
    expect(settlementStage([structure(), structure({ type: 'FARM' }), structure({ type: 'MINE' })])).toEqual({ level: 3, label: 'Village' })
    const town = BUILD_ORDER.slice(0, 5).map((type) => structure({ type }))
    expect(settlementStage(town)).toEqual({ level: 4, label: 'Town' })
    expect(settlementStage(BUILD_ORDER.map((type) => structure({ type })))).toEqual({ level: 5, label: 'City-state' })
  })

  it('ignores unfinished structures', () => {
    expect(settlementStage([structure({ progress: 0.5 })])).toEqual({ level: 0, label: 'Wanderers' })
  })
})

describe('nextStageNeeds', () => {
  it('names the next tier in stage order', () => {
    expect(nextStageNeeds([])).toEqual(['NEST'])
    expect(nextStageNeeds([structure()])).toEqual(['FARM'])
    expect(nextStageNeeds([structure(), structure({ type: 'FARM' })])).toEqual(['MINE'])
    expect(nextStageNeeds([structure(), structure({ type: 'FARM' }), structure({ type: 'MINE' })])).toEqual(['HUT', 'GRANARY'])
    expect(nextStageNeeds(BUILD_ORDER.slice(0, 5).map((type) => structure({ type })))).toEqual(['WALL', 'SHRINE'])
    expect(nextStageNeeds(BUILD_ORDER.map((type) => structure({ type })))).toEqual([])
  })

  it('does not count a construction site as built', () => {
    expect(nextStageNeeds([structure({ progress: 0.5 })])).toEqual(['NEST'])
  })
})
