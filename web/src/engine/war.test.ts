import { beforeEach, describe, expect, it } from 'vitest'
import {
  ALLY_WAR_DRAG, PEACE_VALUE, tickWar, updateWar, WAR_SIEGE_DPS, WAR_TIMEOUT, WARRIORS_PER_SIDE,
} from './war'
import { getRelation, pairKey } from './relations'
import { SKILL_XP } from './skills'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

function setup(): WorldState {
  const world = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
  world.clans = [
    { id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 },
    { id: 'clan-b', name: 'Moss Folk', color: '#00D8A1', foundedAt: 0 },
  ]
  world.structures = [
    { id: 'nest-a', type: 'NEST', x: 400, y: 500, clanId: 'clan-a', health: 120, maxHealth: 120, progress: 1, wood: 4 },
    { id: 'nest-b', type: 'NEST', x: 1600, y: 500, clanId: 'clan-b', health: 120, maxHealth: 120, progress: 1, wood: 4 },
  ]
  world.relations = [{ a: 'clan-a', b: 'clan-b', value: -60 }]
  world.journal = []
  world.creatures = [
    ...['a1', 'a2', 'a3', 'a4'].map((id) => createMockCreature({ id, clanId: 'clan-a', x: 400, y: 500, age: 60 })),
    ...['b1', 'b2', 'b3', 'b4'].map((id) => createMockCreature({ id, clanId: 'clan-b', x: 1600, y: 500, age: 60 })),
  ]
  return world
}

describe('war', () => {
  let world: WorldState

  beforeEach(() => {
    world = setup()
  })

  it('staffs both sides with a war party', () => {
    tickWar(world)

    const parties = [...world.scratchpad.warParties!.values()]
    expect(parties.filter((party) => party.targetClanId === 'clan-b')).toHaveLength(WARRIORS_PER_SIDE)
    expect(parties.filter((party) => party.targetClanId === 'clan-a')).toHaveLength(WARRIORS_PER_SIDE)
  })

  it('does not march from a clan too small to fight', () => {
    world.creatures = world.creatures.filter((creature) => creature.clanId !== 'clan-a' || creature.id === 'a1')

    tickWar(world)

    const parties = [...world.scratchpad.warParties!.values()]
    expect(parties.some((party) => party.targetClanId === 'clan-b')).toBe(false)
    expect(parties.some((party) => party.targetClanId === 'clan-a')).toBe(true)
  })

  it('steers a warrior toward the enemy nest', () => {
    tickWar(world)
    const warrior = world.creatures.find((creature) =>
      creature.clanId === 'clan-a' && world.scratchpad.warParties!.has(creature.id))!
    warrior.direction = { vx: 0, vy: 0 }

    updateWar(world, 1 / 60)

    expect(warrior.direction.vx).toBeGreaterThan(0)
  })

  it('sieges the enemy nest once in reach', () => {
    tickWar(world)
    const warrior = world.creatures.find((creature) =>
      creature.clanId === 'clan-a' && world.scratchpad.warParties!.has(creature.id))!
    warrior.x = 1600
    warrior.y = 500
    const nest = world.structures!.find((structure) => structure.id === 'nest-b')!

    updateWar(world, 1)

    expect(nest.health).toBe(120 - WAR_SIEGE_DPS)
  })

  it('breaks through a wall before reaching the nest it shelters', () => {
    world.structures!.push({
      id: 'wall-b', type: 'WALL', x: 1560, y: 500, clanId: 'clan-b',
      health: 300, maxHealth: 300, progress: 1, wood: 0,
    })
    tickWar(world)
    const warrior = world.creatures.find((creature) =>
      creature.clanId === 'clan-a' && world.scratchpad.warParties!.has(creature.id))!
    warrior.x = 1600
    warrior.y = 500

    updateWar(world, 1)

    const nest = world.structures!.find((structure) => structure.id === 'nest-b')!
    const wall = world.structures!.find((structure) => structure.id === 'wall-b')!
    expect(nest.health).toBe(120)
    expect(wall.health).toBe(300 - WAR_SIEGE_DPS)
  })

  it('lets a veteran guard hit harder and learn from the siege', () => {
    tickWar(world)
    const warrior = world.creatures.find((creature) =>
      creature.clanId === 'clan-a' && world.scratchpad.warParties!.has(creature.id))!
    warrior.x = 1600
    warrior.y = 500
    warrior.skills = { GUARD: 20 } // level 2 -> x1.3
    const nest = world.structures!.find((structure) => structure.id === 'nest-b')!

    updateWar(world, 1)

    expect(nest.health).toBeCloseTo(120 - WAR_SIEGE_DPS * 1.3)
    expect(warrior.skills!.GUARD).toBe(20 + SKILL_XP.SIEGE)
  })

  it('lets War Drums batter harder', () => {
    world.powers = ['war-drums']
    tickWar(world)
    const warrior = world.creatures.find((creature) =>
      creature.clanId === 'clan-a' && world.scratchpad.warParties!.has(creature.id))!
    warrior.x = 1600
    warrior.y = 500
    const nest = world.structures!.find((structure) => structure.id === 'nest-b')!

    updateWar(world, 1)

    expect(nest.health).toBeCloseTo(120 - WAR_SIEGE_DPS * 1.25)
  })

  it('destroys a battered nest and journals it', () => {
    tickWar(world)
    const warrior = world.creatures.find((creature) =>
      creature.clanId === 'clan-a' && world.scratchpad.warParties!.has(creature.id))!
    warrior.x = 1600
    warrior.y = 500
    world.structures!.find((structure) => structure.id === 'nest-b')!.health = 1

    updateWar(world, 1)

    expect(world.scratchpad.deletedStructureIds.has('nest-b')).toBe(true)
    expect(world.journal!.some((entry) => entry.textKey === 'structureSieged')).toBe(true)
  })

  it('drops a party when peace returns', () => {
    tickWar(world)
    world.relations![0].value = -10

    updateWar(world, 1 / 60)

    expect(world.scratchpad.warParties!.size).toBe(0)
  })

  it('prefers a veteran guard for the war party', () => {
    world.creatures.find((creature) => creature.id === 'a4')!.skills = { GUARD: 30 }

    tickWar(world)

    expect(world.scratchpad.warParties!.has('a4')).toBe(true)
  })

  it('marches one extra warrior with Warband', () => {
    world.powers = ['warband']

    tickWar(world)

    const parties = [...world.scratchpad.warParties!.values()]
    expect(parties.filter((party) => party.targetClanId === 'clan-b')).toHaveLength(WARRIORS_PER_SIDE + 1)
  })

  it('drags allies toward the war', () => {
    world.clans!.push({ id: 'clan-c', name: 'Tide Walkers', color: '#36C5F0', foundedAt: 0 })
    world.relations!.push({ a: 'clan-a', b: 'clan-c', value: 60 })

    tickWar(world)

    expect(getRelation(world, 'clan-b', 'clan-c')).toBe(-ALLY_WAR_DRAG)
  })

  it('does not drag a clan allied with both sides', () => {
    world.clans!.push({ id: 'clan-c', name: 'Tide Walkers', color: '#36C5F0', foundedAt: 0 })
    world.relations!.push(
      { a: 'clan-a', b: 'clan-c', value: 60 },
      { a: 'clan-b', b: 'clan-c', value: 60 },
    )

    tickWar(world)

    expect(getRelation(world, 'clan-b', 'clan-c')).toBe(60)
  })

  it('exhausts a long war into peace', () => {
    world.scratchpad.warTimers = new Map([[pairKey('clan-a', 'clan-b'), WAR_TIMEOUT - 1]])

    tickWar(world)

    expect(world.relations![0].value).toBe(PEACE_VALUE)
    expect(world.journal!.some((entry) => entry.textKey === 'warEnded')).toBe(true)
  })
})
