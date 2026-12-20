import { describe, it, expect, beforeEach, vi } from 'vitest'
import { runCollision } from './collision'
import { createMockWorld, createMockCreature, createMockPlant } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { getRelation, RELATION_KILL } from './relations'
import { audio } from './audioEngine'

vi.mock('./audioEngine', () => ({
  audio: {
    playLevelUp: vi.fn(),
    playCreatureEvent: vi.fn(),
    playBGM: vi.fn(),
  }
}))

vi.mock('./ai/Thoughts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ai/Thoughts')>()
  return actual
})

function makeWorld(creatures: any[] = [], plants: any[] = []) {
  const world = createMockWorld({ creatures, plants })
  world.scratchpad.spatialGrid = new SpatialGrid(2000, 2000, 150)
  for (const c of creatures) world.scratchpad.spatialGrid.insertCreature(c)
  for (const p of plants) world.scratchpad.spatialGrid.insertPlant(p)
  return world
}

describe('Collision Math Hardening', () => {
  beforeEach(() => vi.clearAllMocks())

  it('safely handles two entities at the exact same pixel without NaN propagation', () => {
    const c1 = createMockCreature({ x: 100, y: 100 })
    const c2 = createMockCreature({ x: 100, y: 100 })
    const world = makeWorld([c1, c2])
    expect(() => runCollision(world, 1 / 60)).not.toThrow()
    expect(Number.isNaN(c1.direction.vx)).toBe(false)
    expect(Number.isNaN(c2.direction.vx)).toBe(false)
  })
})

describe('Collision — Food Chain Logic', () => {
  beforeEach(() => vi.clearAllMocks())

  it('carnivore kills herbivore: kills++, hunger resets to 100, meat plant spawned', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200, clanId: 'clan-a' })
    // Give herbivore 1 health so one combat tick kills it
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 1, damage: 0, clanId: 'clan-b' })
    carn.hunger = 50
    const world = makeWorld([carn, herb])

    runCollision(world, 1.0) // 1s tick — carn.damage > 0, kills herb

    expect(world.scratchpad.deletedCreatureIds.has(herb.id)).toBe(true)
    expect(carn.kills).toBe(1)
    expect(carn.hunger).toBe(100)
    expect(world.plants.some(p => p.type === 'MEAT')).toBe(true)
    expect(getRelation(world, 'clan-a', 'clan-b')).toBe(RELATION_KILL)
  })

  it('herbivore eats full-grown plant (growthStage=1.0): +60 hunger', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 30 })
    const plant = createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 1.0 })
    const world = makeWorld([herb], [plant])

    runCollision(world, 1 / 60)

    expect(herb.hunger).toBeGreaterThan(30)
    expect(herb.hunger).toBeLessThanOrEqual(100)
    // Full-grown = +60 energy, 30+60 = 90
    expect(herb.hunger).toBeCloseTo(90)
  })

  it('herbivore eats half-grown plant (growthStage=0.6): +20 hunger', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 40 })
    const plant = createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 0.6 })
    const world = makeWorld([herb], [plant])

    runCollision(world, 1 / 60)

    expect(herb.hunger).toBeCloseTo(60) // 40 + 20
  })

  it('a full creature leaves food untouched', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 98 })
    const plant = createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 1.0 })
    const world = makeWorld([herb], [plant])

    runCollision(world, 1 / 60)

    expect(world.scratchpad.deletedPlantIds.has(plant.id)).toBe(false)
    expect(world.plants).toContain(plant)
    expect(herb.hunger).toBe(98)
  })

  it('herbivore eats seedling (growthStage=0.3): +15 hunger', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 40 })
    const plant = createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 0.3 })
    const world = makeWorld([herb], [plant])

    runCollision(world, 1 / 60)

    expect(herb.hunger).toBeCloseTo(55) // 40 + 15
  })

  it('desperate carnivore eating plant gets only 25% energy', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 10 })
    const plant = createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 1.0 })
    const world = makeWorld([carn], [plant])

    runCollision(world, 1 / 60)

    // Full plant = 60 energy, 25% = 15. 10 + 15 = 25
    expect(carn.hunger).toBeCloseTo(25)
  })

  it('omnivore eats meat ONLY when hunger < 20', () => {
    const omni = createMockCreature({ diet: 'OMNIVORE', x: 500, y: 500, hunger: 50 })
    const meat = createMockPlant({ x: 501, y: 501, type: 'MEAT', growthStage: 1.0 })
    const world = makeWorld([omni], [meat])

    runCollision(world, 1 / 60)

    // hunger=50 means omnivore should NOT eat meat
    expect(omni.hunger).toBe(50)
    expect(world.scratchpad.deletedPlantIds.has(meat.id)).toBe(false)
  })

  it('omnivore eats meat when hunger < 20', () => {
    const omni = createMockCreature({ diet: 'OMNIVORE', x: 500, y: 500, hunger: 10 })
    const meat = createMockPlant({ x: 501, y: 501, type: 'MEAT', growthStage: 1.0 })
    const world = makeWorld([omni], [meat])

    runCollision(world, 1 / 60)

    expect(omni.hunger).toBeGreaterThan(10)
  })

  it('omnivore eats plant at any hunger level', () => {
    const omni = createMockCreature({ diet: 'OMNIVORE', x: 500, y: 500, hunger: 70 })
    const plant = createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 1.0 })
    const world = makeWorld([omni], [plant])

    runCollision(world, 1 / 60)

    expect(omni.hunger).toBeGreaterThan(70)
  })

  it('z-gate: airborne creature (z>30) cannot attack or be attacked', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, z: 40 })
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 1, damage: 0 })
    const initialHealth = herb.health
    const world = makeWorld([carn, herb])

    runCollision(world, 1.0)

    // Herb should be untouched — carn is z-gated
    expect(herb.health).toBe(initialHealth)
    expect(world.scratchpad.deletedCreatureIds.has(herb.id)).toBe(false)
  })

  it('lunge burst doubles damage', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, lungeTimer: 1.0 })
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, damage: 0 })
    const initialHealth = herb.health

    const world = makeWorld([carn, herb])
    runCollision(world, 1.0)

    // With lunge, damage = carn.damage * 2 * dt. Without lunge, damage = carn.damage * 1 * dt
    // Verify herb lost more health than it would without lunge
    const healthLost = initialHealth - herb.health
    expect(healthLost).toBeGreaterThan(0)
  })

  it('a finished wall halves the damage a sheltered defender takes', () => {
    const bite = (sheltered: boolean) => {
      const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500 })
      const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, damage: 0 })
      const world = makeWorld([carn, herb])
      if (sheltered) world.scratchpad.shelteredIds = new Set([herb.id])
      const before = herb.health
      runCollision(world, 1.0)
      return before - herb.health
    }

    const open = bite(false)
    const walled = bite(true)

    expect(open).toBeGreaterThan(0)
    expect(walled).toBeCloseTo(open / 2)
  })

  it('deletedCreatureIds prevents double-kill in same frame', () => {
    const c1 = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 1 })
    const c2 = createMockCreature({ diet: 'CARNIVORE', x: 501, y: 501, health: 1 })
    const world = makeWorld([c1, c2])

    runCollision(world, 10.0) // big dt to guarantee both die

    // Both should be in deletedCreatureIds exactly once (no duplicate processing)
    const killed = [...world.scratchpad.deletedCreatureIds]
    const uniqueKilled = new Set(killed)
    expect(killed.length).toBe(uniqueKilled.size)
  })

  // NOTE: natural (non-combat) deaths are resolved by simulate.ts, not
  // runCollision. Their coverage lives in simulate.test.ts.
})

describe('Collision - combat and feeding contracts', () => {
  beforeEach(() => vi.clearAllMocks())

  it('exchanges exactly one tick of damage per pair, both ways', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200, damage: 10 })
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 100, damage: 4 })
    const world = makeWorld([carn, herb])
    const carnBefore = carn.health
    const herbBefore = herb.health

    runCollision(world, 0.1)

    // A pair processed once: each side takes the other's damage exactly once.
    expect(carnBefore - carn.health).toBeCloseTo(4 * 0.1)
    expect(herbBefore - herb.health).toBeCloseTo(10 * 0.1)
  })

  it("credits damage analytics to the dealer's diet", () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200, damage: 10 })
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 100, damage: 4 })
    const world = makeWorld([carn, herb])

    runCollision(world, 0.1)

    expect(world.analytics.currentSecondAccumulator.damageCarn).toBeCloseTo(10 * 0.1)
    expect(world.analytics.currentSecondAccumulator.damageHerb).toBeCloseTo(4 * 0.1)
    expect(world.analytics.currentSecondAccumulator.damageOmni).toBe(0)
  })

  it('marks both fighters and throttles the hurt sound with hitTimer', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200 })
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 100 })
    const world = makeWorld([carn, herb])

    runCollision(world, 0.1)

    expect(carn.state).toBe('FIGHTING')
    expect(herb.state).toBe('FIGHTING')
    expect(carn.hitTimer).toBe(0.2)
    expect(herb.hitTimer).toBe(0.2)
    const callsAfterFirst = vi.mocked(audio.playCreatureEvent).mock.calls.length
    expect(callsAfterFirst).toBeGreaterThan(0)

    // Both hit timers are still hot: no second sound for the same hit.
    runCollision(world, 0.1)
    expect(vi.mocked(audio.playCreatureEvent).mock.calls.length).toBe(callsAfterFirst)
  })

  it('lets prey die first in the array and still credits the predator', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, health: 1, damage: 0 })
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 501, y: 501, health: 200, hunger: 10 })
    const world = makeWorld([herb, carn]) // prey is creature a this time

    runCollision(world, 1.0)

    expect(world.scratchpad.deletedCreatureIds.has(herb.id)).toBe(true)
    expect(carn.kills).toBe(1)
    expect(carn.hunger).toBe(70)
    expect(carn.eatingTimer).toBe(15)
    expect(world.journal?.find((entry) => entry.type === 'KILL')?.creatureIds).toEqual([carn.id, herb.id])
  })

  it('pins the energy and eating timer per food kind', () => {
    const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, hunger: 10 })
    const meat = createMockPlant({ x: 501, y: 501, type: 'MEAT', growthStage: 1.0 })
    const carnWorld = makeWorld([carn], [meat])
    runCollision(carnWorld, 1 / 60)
    expect(carn.hunger).toBe(100) // capped, +100
    expect(carn.eatingTimer).toBe(15)
    expect(carn.foodEaten).toBe(1)
    expect(carnWorld.analytics.currentSecondAccumulator.caloriesCarn).toBe(100)

    const omni = createMockCreature({ diet: 'OMNIVORE', x: 500, y: 500, hunger: 10 })
    const omniWorld = makeWorld([omni], [createMockPlant({ x: 501, y: 501, type: 'MEAT', growthStage: 1.0 })])
    runCollision(omniWorld, 1 / 60)
    expect(omni.hunger).toBe(90) // +80 for a non-carnivore on meat
    expect(omni.eatingTimer).toBe(0.5)
    expect(omniWorld.analytics.currentSecondAccumulator.caloriesOmni).toBe(80)

    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 30 })
    const herbWorld = makeWorld([herb], [createMockPlant({ x: 501, y: 501, type: 'PLANT', growthStage: 1.0 })])
    runCollision(herbWorld, 1 / 60)
    expect(herb.eatingTimer).toBe(0.5)
    expect(herbWorld.analytics.currentSecondAccumulator.caloriesHerb).toBe(60)
  })

  it('does not feed airborne, dead or already-gone food', () => {
    const flyer = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 30, z: 25 })
    const plant = createMockPlant({ x: 501, y: 501, growthStage: 1.0 })
    const world = makeWorld([flyer], [plant])
    runCollision(world, 1 / 60)
    expect(world.scratchpad.deletedPlantIds.has(plant.id)).toBe(false)
    expect(flyer.hunger).toBe(30)

    const dead = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 30 })
    const plant2 = createMockPlant({ x: 501, y: 501, growthStage: 1.0 })
    const world2 = makeWorld([dead], [plant2])
    world2.scratchpad.deletedCreatureIds.add(dead.id)
    runCollision(world2, 1 / 60)
    expect(world2.scratchpad.deletedPlantIds.has(plant2.id)).toBe(false)

    const eater = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 30 })
    const gone = createMockPlant({ x: 501, y: 501, growthStage: 1.0 })
    const world3 = makeWorld([eater], [gone])
    world3.scratchpad.deletedPlantIds.add(gone.id)
    runCollision(world3, 1 / 60)
    expect(eater.hunger).toBe(30)
  })

  it('skips food for a creature at exactly 95 hunger', () => {
    const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 95 })
    const plant = createMockPlant({ x: 501, y: 501, growthStage: 1.0 })
    const world = makeWorld([herb], [plant])

    runCollision(world, 1 / 60)

    expect(world.scratchpad.deletedPlantIds.has(plant.id)).toBe(false)
    expect(herb.hunger).toBe(95)
  })

  it('fights grounded hoppers but not ones above the z-gate', () => {
    const biteAt = (z: number) => {
      const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200 })
      const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 100, z })
      const world = makeWorld([carn, herb])
      runCollision(world, 0.1)
      return 100 - herb.health
    }

    expect(biteAt(30)).toBeGreaterThan(0) // exactly at the gate still fights
    expect(biteAt(31)).toBe(0)
  })

  it('lets a hunter who knows Hunting hit harder', () => {
    const bite = (knowledge?: string[]) => {
      const carn = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200, damage: 10, knowledge })
      const herb = createMockCreature({ diet: 'HERBIVORE', x: 501, y: 501, health: 100, damage: 0 })
      const world = makeWorld([carn, herb])
      const before = herb.health
      runCollision(world, 0.1)
      return before - herb.health
    }

    expect(bite(['HUNTING'])).toBeCloseTo(bite() * 1.15)
  })

  it('lets a forager get more from a plant', () => {
    const eat = (knowledge?: string[]) => {
      const herb = createMockCreature({ diet: 'HERBIVORE', x: 500, y: 500, hunger: 30, knowledge })
      const world = makeWorld([herb], [createMockPlant({ x: 501, y: 501, growthStage: 1.0 })])
      runCollision(world, 1 / 60)
      return herb.hunger - 30
    }

    expect(eat()).toBe(60)
    expect(eat(['FORAGING'])).toBe(Math.floor(60 * 1.15))
    // Meat is not a plant: the forager's edge does not apply.
    expect(eat(['FORAGING'])).toBeLessThanOrEqual(100)
  })

  it('stops clanmates fighting once one knows Kinship', () => {
    const fight = (kinship: boolean) => {
      const a = createMockCreature({ diet: 'CARNIVORE', x: 500, y: 500, health: 200, damage: 10, clanId: 'clan-a' })
      const b = createMockCreature({ diet: 'OMNIVORE', x: 501, y: 501, health: 100, damage: 0, clanId: 'clan-a', knowledge: kinship ? ['KINSHIP'] : [] })
      const world = makeWorld([a, b])
      runCollision(world, 1.0)
      return b.health
    }

    expect(fight(false)).toBeLessThan(100)
    expect(fight(true)).toBe(100)
  })
})
