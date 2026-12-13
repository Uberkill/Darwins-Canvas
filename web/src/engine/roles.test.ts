import { describe, expect, it } from 'vitest'
import { GUARD_PANIC, HEAL_RATE, REPAIR_RATE, ROLE_MIN_HUNGER, updateRoles } from './roles'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { Creature, WorldState } from '../types'

function setup(): { world: WorldState; healer: Creature; patient: Creature } {
  const world = createMockWorld()
  world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
  const healer = createMockCreature({
    id: 'healer', clanId: 'clan-a', x: 500, y: 500, hunger: 80, skills: { HEALER: 20 },
  })
  const patient = createMockCreature({
    id: 'patient', clanId: 'clan-a', x: 700, y: 500, health: 30, maxHealth: 100,
  })
  world.creatures = [healer, patient]
  return { world, healer, patient }
}

describe('roles', () => {
  it('walks a healer to the most wounded clanmate', () => {
    const { world, healer } = setup()
    healer.direction = { vx: 0, vy: 0 }

    updateRoles(world, 1 / 60)

    expect(healer.direction.vx).toBeGreaterThan(0)
  })

  it('heals a clanmate in reach and learns from it', () => {
    const { world, healer, patient } = setup()
    patient.x = healer.x + 10

    updateRoles(world, 1)

    expect(patient.health).toBeCloseTo(30 + HEAL_RATE)
    expect(healer.skills!.HEALER).toBeGreaterThan(20)
  })

  it('ignores the wounded of other clans', () => {
    const { world, healer, patient } = setup()
    patient.clanId = 'clan-b'
    patient.x = healer.x + 10
    healer.direction = { vx: 0, vy: 0 }

    updateRoles(world, 1)

    expect(healer.direction).toEqual({ vx: 0, vy: 0 })
    expect(patient.health).toBe(30)
  })

  it('does not pull a hungry, busy or fleeing creature away', () => {
    const { world, healer } = setup()
    healer.direction = { vx: 0, vy: 0 }

    healer.hunger = ROLE_MIN_HUNGER - 1
    updateRoles(world, 1)
    expect(healer.direction).toEqual({ vx: 0, vy: 0 })

    healer.hunger = 80
    healer.behavior = 'FORAGING'
    updateRoles(world, 1)
    expect(healer.direction).toEqual({ vx: 0, vy: 0 })

    healer.behavior = 'WANDERING'
    world.scratchpad.workOrders = new Map([['healer', {
      structureId: 's', phase: 'BUILD', resource: 'WOOD',
      gatherX: 0, gatherY: 0, timer: 0, carried: 0, fromStockpile: false,
    }]])
    updateRoles(world, 1)
    expect(healer.direction).toEqual({ vx: 0, vy: 0 })
  })

  it('sends an idle builder to repair the clan\'s damaged building', () => {
    const world = createMockWorld()
    world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    world.structures = [{
      id: 'hut', type: 'HUT', x: 700, y: 500, clanId: 'clan-a',
      health: 40, maxHealth: 100, progress: 1, wood: 0,
    }]
    const builder = createMockCreature({
      id: 'builder', clanId: 'clan-a', x: 500, y: 500, hunger: 80, skills: { BUILDER: 20 },
    })
    world.creatures = [builder]
    builder.direction = { vx: 0, vy: 0 }

    updateRoles(world, 1 / 60)

    expect(builder.direction.vx).toBeGreaterThan(0)
  })

  it('repairs in reach but never an enemy building', () => {
    const world = createMockWorld()
    world.clans = [
      { id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 },
      { id: 'clan-b', name: 'Moss Folk', color: '#00D8A1', foundedAt: 0 },
    ]
    const hut = {
      id: 'hut', type: 'HUT' as const, x: 700, y: 500, clanId: 'clan-a',
      health: 40, maxHealth: 100, progress: 1, wood: 0,
    }
    world.structures = [hut]
    const builder = createMockCreature({
      id: 'builder', clanId: 'clan-a', x: 690, y: 500, hunger: 80, skills: { BUILDER: 20 },
    })
    world.creatures = [builder]

    updateRoles(world, 1)
    expect(hut.health).toBeCloseTo(40 + REPAIR_RATE)

    hut.clanId = 'clan-b'
    hut.health = 40
    updateRoles(world, 1)
    expect(hut.health).toBe(40)
  })

  it('sends a guard at a hungry predator near the nest', () => {
    const world = createMockWorld()
    world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    world.structures = [{
      id: 'nest', type: 'NEST', x: 500, y: 500, clanId: 'clan-a',
      health: 120, maxHealth: 120, progress: 1, wood: 4,
    }]
    const guard = createMockCreature({
      id: 'guard', clanId: 'clan-a', x: 500, y: 500, hunger: 80, skills: { GUARD: 20 },
    })
    const raider = createMockCreature({
      id: 'raider', diet: 'CARNIVORE', clanId: 'clan-b', x: 800, y: 500, hunger: 50,
    })
    world.creatures = [guard, raider]
    guard.direction = { vx: 0, vy: 0 }

    updateRoles(world, 1 / 60)

    expect(guard.direction.vx).toBeGreaterThan(0)
  })

  it('intimidates a raider in reach and ignores a sated one', () => {
    const world = createMockWorld()
    world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    world.structures = [{
      id: 'nest', type: 'NEST', x: 500, y: 500, clanId: 'clan-a',
      health: 120, maxHealth: 120, progress: 1, wood: 4,
    }]
    const guard = createMockCreature({
      id: 'guard', clanId: 'clan-a', x: 500, y: 500, hunger: 80, skills: { GUARD: 20 },
    })
    const raider = createMockCreature({
      id: 'raider', diet: 'CARNIVORE', clanId: 'clan-b', x: 510, y: 500, hunger: 50, panicTimer: 0,
    })
    world.creatures = [guard, raider]

    updateRoles(world, 1)
    expect(raider.panicTimer).toBeGreaterThanOrEqual(GUARD_PANIC)
    expect(guard.skills!.GUARD).toBeGreaterThan(20)

    raider.panicTimer = 0
    raider.hunger = 95
    updateRoles(world, 1)
    expect(raider.panicTimer).toBe(0)
  })

  it('sends an idle shaman back to the shrine', () => {
    const world = createMockWorld()
    world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]
    world.structures = [{
      id: 'shrine', type: 'SHRINE', x: 900, y: 500, clanId: 'clan-a',
      health: 1, maxHealth: 1, progress: 1, wood: 0,
    }]
    const shaman = createMockCreature({
      id: 'shaman', clanId: 'clan-a', x: 500, y: 500, hunger: 80, skills: { SHAMAN: 30 },
    })
    world.creatures = [shaman]
    shaman.direction = { vx: 0, vy: 0 }

    updateRoles(world, 1 / 60)

    expect(shaman.direction.vx).toBeGreaterThan(0)
  })
})
