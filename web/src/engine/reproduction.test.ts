import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkReproduction, spawnBaby } from './reproduction'
import { generateTintedImage } from '../renderer/imageCache'
import { createMockWorld, createMockCreature } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { setRandomFn, resetRandom } from './random'
import { COURTSHIP_DURATION, STARTING_HUNGER } from '../constants'
import { calculateCreatureStats } from './creatureFactory'
import { getRelation, RELATION_MATING } from './relations'
import type { Creature, LineageNode } from '../types'

vi.mock('../renderer/imageCache', () => ({
  generateTintedImage: vi.fn(),
}))

function makeWorld(creatures: Creature[]) {
  const world = createMockWorld({ creatures })
  world.scratchpad.spatialGrid = new SpatialGrid(world.worldWidth, world.worldHeight, 150)
  for (const c of creatures) world.scratchpad.spatialGrid.insertCreature(c)
  return world
}

function adult(diet: Creature['diet'], over: Partial<Creature> = {}): Creature {
  return createMockCreature({
    diet, x: 1000, y: 1000, hunger: 100, age: 60, reproductionCooldown: 0, ...over,
  })
}

function dance(world: ReturnType<typeof makeWorld>): Creature[] {
  let babies: Creature[] = []
  const frames = Math.ceil((COURTSHIP_DURATION + 0.5) * 60)
  for (let i = 0; i < frames; i++) babies = babies.concat(checkReproduction(world, 1 / 60))
  return babies
}

describe('checkReproduction', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => resetRandom())

  it('pairs two eligible creatures and births exactly one baby', () => {
    const a = adult('HERBIVORE', { id: 'a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100 })
    const world = makeWorld([a, b])

    const babies = dance(world)

    expect(babies).toHaveLength(1)
    expect(a.mateId ?? null).toBeNull()
    expect(b.mateId ?? null).toBeNull()
    expect(a.reproductionCooldown).toBeGreaterThan(0)
    expect(b.reproductionCooldown).toBeGreaterThan(0)
  })

  it('blends both parents into the baby stats', () => {    const a = adult('HERBIVORE', { id: 'a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100 })
    a.baseStats.speed = 100
    b.baseStats.speed = 200
    const world = makeWorld([a, b])

    const [baby] = dance(world)

    // Average 150 with at most 5% mutation.
    expect(baby.baseStats.speed).toBeGreaterThan(150 * 0.9)
    expect(baby.baseStats.speed).toBeLessThan(150 * 1.1)
  })

  it('charges both parents equally for a mated birth', () => {
    const a = adult('HERBIVORE', { id: 'a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100 })
    const world = makeWorld([a, b])

    const babies = dance(world)
    expect(babies).toHaveLength(1)

    // Courtship charges both parents; spawnBaby used to charge the parent
    // that happened to finish the dance a second time.
    expect(a.hunger).toBe(b.hunger)
    expect(a.health).toBe(b.health)
  })

  it('a creature that died this tick cannot complete a birth', () => {
    setRandomFn(() => 1) // budding never fires
    const dead = adult('HERBIVORE', { id: 'dead', health: -1, courtshipTimer: 0.01, mateId: 'mate' })
    const mate = adult('HERBIVORE', { id: 'mate', x: 1100 })
    const world = makeWorld([dead, mate])

    const babies = checkReproduction(world, 1 / 60)

    expect(babies).toHaveLength(0)
  })

  it('does not court close kin', () => {
    const parent = adult('HERBIVORE', { id: 'parent' })
    const child = adult('HERBIVORE', { id: 'child', x: 1100, parentId: 'parent' })
    const world = makeWorld([parent, child])

    const node = (id: string, parentId: string | null): LineageNode => ({
      id, parentId, name: id, generation: parentId ? 2 : 1, diet: 'HERBIVORE',
      movement: 'CRAWLER', size: 'MEDIUM', hueShift: 0, bornAt: 0,
    })
    world.lineage = [node('parent', null), node('child', 'parent')]

    setRandomFn(() => 1) // budding never fires
    for (let i = 0; i < 120; i++) checkReproduction(world, 1 / 60)

    expect(parent.mateId ?? null).toBeNull()
    expect(child.mateId ?? null).toBeNull()
  })

  it('does not court across clans at war', () => {
    const a = adult('HERBIVORE', { id: 'a', clanId: 'clan-a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100, clanId: 'clan-b' })
    const world = makeWorld([a, b])
    world.relations = [{ a: 'clan-a', b: 'clan-b', value: -80 }]
    setRandomFn(() => 1) // budding never fires

    for (let i = 0; i < 120; i++) checkReproduction(world, 1 / 60)

    expect(a.mateId ?? null).toBeNull()
    expect(b.mateId ?? null).toBeNull()
  })

  it('warms relations when two clans mate', () => {
    const a = adult('HERBIVORE', { id: 'a', clanId: 'clan-a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100, clanId: 'clan-b' })
    const world = makeWorld([a, b])

    dance(world)

    expect(getRelation(world, 'clan-a', 'clan-b')).toBe(RELATION_MATING)
  })

  it('still buds when no partner exists', () => {
    const solo = adult('HERBIVORE')
    const world = makeWorld([solo])
    setRandomFn(() => 0)

    const babies = checkReproduction(world, 1 / 60)

    expect(babies).toHaveLength(1)
  })

  it('bonds the pair and starts parental care after a mated birth', () => {
    const a = adult('HERBIVORE', { id: 'a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100 })
    const world = makeWorld([a, b])

    dance(world)

    expect(a.bondId).toBe('b')
    expect(b.bondId).toBe('a')
    expect(a.careTimer).toBeGreaterThan(0)
    expect(b.careTimer).toBeGreaterThan(0)
    expect(a.careTargetId).toBeTruthy()
    expect(a.careTargetId).toBe(b.careTargetId)
  })

  it('prefers a bonded partner over a closer stranger', () => {
    const a = adult('HERBIVORE', { id: 'a', bondId: 'b' })
    const b = adult('HERBIVORE', { id: 'b', x: 1350 }) // 350px away, within the bond radius
    const c = adult('HERBIVORE', { id: 'c', x: 1050 }) // 50px away
    const world = makeWorld([a, b, c])

    checkReproduction(world, 1 / 60)

    expect(a.mateId).toBe('b')
  })
})

describe('spawnBaby', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => resetRandom())

  it('inherits the memes of both parents as a fresh array', () => {
    const mother = adult('HERBIVORE', { id: 'm1', knowledge: ['FORAGING'] })
    const father = adult('HERBIVORE', { id: 'm2', knowledge: ['KINSHIP'] })

    const baby = spawnBaby(mother, 2000, 1000, 5, father)

    expect([...(baby.knowledge ?? [])].sort()).toEqual(['FORAGING', 'KINSHIP'])
    expect(baby.knowledge).not.toBe(mother.knowledge)
    expect(baby.knowledge).not.toBe(father.knowledge)
  })

  it('returns a fresh newborn, not a copy of the parent', () => {
    const parent = adult('HERBIVORE', {
      id: 'p', health: 100, hunger: 100, kills: 9, foodEaten: 9, level: 4,
      direction: { vx: 1, vy: 0 }, hitTimer: 1, eatingTimer: 1, mateId: 'm',
      bondId: 'b', careTimer: 5, speechUntil: 99,
    })

    const baby = spawnBaby(parent, 2000, 1000, 12)

    expect(baby.id).not.toBe('p')
    expect(baby.parentId).toBe('p')
    expect(baby.generation).toBe(parent.generation + 1)
    expect(baby.age).toBe(0)
    expect(baby.level).toBe(1)
    expect(baby.kills).toBe(0)
    expect(baby.foodEaten).toBe(0)
    expect(baby.currentScale).toBe(0.5)
    expect(baby.health).toBe(baby.maxHealth)
    expect(baby.hunger).toBe(STARTING_HUNGER)
    expect(baby.stamina).toBe(100)
    expect(baby.maxStamina).toBe(100)
    expect(baby.state).toBe('IDLE')
    expect(baby.behavior).toBe('WANDERING')
    expect(baby.mood).toBe('HAPPY')
    expect(baby.intent).toBe('Just born!')
    expect(baby.direction).toEqual({ vx: -1, vy: -0 })
    expect(baby.reproductionCooldown).toBe(12)
    expect(baby.mateId).toBeNull()
    expect(baby.bondId).toBeNull()
    expect(baby.careTimer).toBe(0)
    expect(baby.careTargetId).toBeNull()
    expect(baby.speechUntil).toBe(0)
    expect(baby.hitTimer).toBe(0)
    expect(baby.eatingTimer).toBe(0)
    expect(baby.z).toBe(0)
    expect(baby.targetId).toBeNull()
  })

  it('charges the budding parent but not a mated one', () => {
    const budder = adult('HERBIVORE', { hunger: 100, health: 100 })
    spawnBaby(budder, 2000, 1000, 5)
    expect(budder.hunger).toBe(60)
    expect(budder.health).toBe(90)

    const mated = adult('HERBIVORE', { hunger: 100, health: 100 })
    spawnBaby(mated, 2000, 1000, 5, adult('HERBIVORE', { id: 'other' }))
    expect(mated.hunger).toBe(100)
    expect(mated.health).toBe(100)
  })

  it('keeps the baby inside the world', () => {
    const parent = adult('HERBIVORE', { x: 0, y: 0, direction: { vx: -1, vy: -1 } })

    const baby = spawnBaby(parent, 2000, 1000, 5)

    expect(baby.x).toBe(10)
    expect(baby.y).toBe(10)
  })

  it('generates a tinted image for every baked frame', () => {
    const parent = adult('HERBIVORE', {
      bakedSprites: { IDLE: 'i', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' },
    })

    spawnBaby(parent, 2000, 1000, 5)

    expect(generateTintedImage).toHaveBeenCalledTimes(4)
  })

  it('gives carnivores a longer potential lifespan', () => {
    const herb = spawnBaby(adult('HERBIVORE'), 2000, 1000, 5)
    const carn = spawnBaby(adult('CARNIVORE'), 2000, 1000, 5)

    expect(herb.maxAge).toBeGreaterThanOrEqual(300 * 0.8)
    expect(herb.maxAge).toBeLessThanOrEqual(300 * 1.2)
    expect(carn.maxAge).toBeGreaterThanOrEqual(420 * 0.8)
  })

  it('clamps mutated stats to three times the species baseline', () => {
    setRandomFn(() => 0.5) // no mutation
    const parent = adult('HERBIVORE')
    parent.baseStats.speed = 100000

    const baby = spawnBaby(parent, 2000, 1000, 5)

    const baseline = calculateCreatureStats('MEDIUM', 'CRAWLER', 'HERBIVORE', [])
    expect(baby.speed).toBeLessThanOrEqual(baseline.speed * 3)
    expect(baby.speed).toBeGreaterThanOrEqual(10)
  })

  it('keeps bravery within 0..1', () => {
    setRandomFn(() => 1)
    expect(spawnBaby(adult('HERBIVORE', { bravery: 1 }), 2000, 1000, 5).bravery).toBe(1)

    setRandomFn(() => 0)
    expect(spawnBaby(adult('HERBIVORE', { bravery: 0 }), 2000, 1000, 5).bravery).toBe(0)
  })

  it('wraps the hue shift into 0..359', () => {
    setRandomFn(() => 1)

    const baby = spawnBaby(adult('HERBIVORE', { hueShift: 359 }), 2000, 1000, 5)

    expect(baby.hueShift).toBeGreaterThanOrEqual(0)
    expect(baby.hueShift).toBeLessThan(360)
  })

  it('derives metabolic cost from the mutated stats', () => {
    setRandomFn(() => 0.5) // exact midpoint: every factor is 1
    const parent = adult('HERBIVORE', { baseDrainRate: 10 })

    const baby = spawnBaby(parent, 2000, 1000, 5)

    expect(baby.hungerDrainRate).toBeCloseTo(10)
  })
})

describe('checkReproduction guards', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => resetRandom())

  it('does nothing at the global population cap', () => {
    const world = createMockWorld({ worldWidth: 100, worldHeight: 100, creatures: [adult('HERBIVORE')] })

    expect(checkReproduction(world, 1 / 60)).toEqual([])
  })

  it('counts down a reproduction cooldown before courting again', () => {
    const parent = adult('HERBIVORE', { reproductionCooldown: 1 })
    const world = makeWorld([parent])

    checkReproduction(world, 0.5)

    expect(parent.reproductionCooldown).toBeCloseTo(0.5)
  })

  it('does not court or bud while hungry or too young', () => {
    setRandomFn(() => 0)
    const hungry = adult('HERBIVORE', { hunger: 0 })
    const young = adult('HERBIVORE', { age: 1, x: 2000 })

    expect(checkReproduction(makeWorld([hungry]), 1 / 60)).toEqual([])
    expect(checkReproduction(makeWorld([young]), 1 / 60)).toEqual([])
  })

  it('skips creatures the caller excluded', () => {
    setRandomFn(() => 0)
    const solo = adult('HERBIVORE')
    const world = makeWorld([solo])

    expect(checkReproduction(world, 1 / 60, new Set([solo.id]))).toEqual([])
  })

  it('drops a courtship whose mate vanished', () => {
    const lonely = adult('HERBIVORE', { courtshipTimer: 1, mateId: 'gone' })
    const world = makeWorld([lonely])

    checkReproduction(world, 1 / 60)

    expect(lonely.courtshipTimer).toBe(0)
    expect(lonely.mateId).toBeNull()
  })

  it('cannot court across diets', () => {
    setRandomFn(() => 1) // no budding
    const herb = adult('HERBIVORE', { id: 'h' })
    const carn = adult('CARNIVORE', { id: 'c', x: 1050 })
    const world = makeWorld([herb, carn])

    checkReproduction(world, 1 / 60)

    expect(herb.mateId ?? null).toBeNull()
    expect(carn.mateId ?? null).toBeNull()
  })

  it('records a mated birth with a heart effect', () => {
    const a = adult('HERBIVORE', { id: 'a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100 })
    const world = makeWorld([a, b])

    dance(world)

    expect(world.visualEffects?.some((e) => e.type === 'HEART')).toBe(true)
    expect(world.journal?.some((e) => e.textKey === 'matedBirth')).toBe(true)
  })

  it('assigns parental care to a budded baby', () => {
    setRandomFn(() => 0)
    const solo = adult('HERBIVORE')
    const world = makeWorld([solo])

    const [baby] = checkReproduction(world, 1 / 60)

    expect(solo.careTimer).toBeGreaterThan(0)
    expect(solo.careTargetId).toBe(baby.id)
  })

  it('stops carnivores breeding while prey is scarce', () => {
    setRandomFn(() => 1) // no budding
    const c1 = adult('CARNIVORE', { id: 'c1' })
    const c2 = adult('CARNIVORE', { id: 'c2', x: 1100 })
    const world = makeWorld([c1, c2])

    checkReproduction(world, 1 / 60)
    expect(c1.mateId ?? null).toBeNull()

    // Enough prey for the pack to sustain itself.
    world.creatures.push(...[1000, 1050, 1100, 1150].map((x, i) =>
      adult('HERBIVORE', { id: `h${i}`, x, y: 1000 })))
    for (let i = 0; i < 3; i++) checkReproduction(world, 1 / 60)

    expect(c1.mateId).toBe('c2')
  })
})
