import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkReproduction, spawnBaby } from './reproduction'
import { generateTintedImage } from '../renderer/imageCache'
import { createMockWorld, createMockCreature } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { setRandomFn, resetRandom } from './random'
import { COURTSHIP_DURATION, STARTING_HUNGER, BOND_REUNION_RADIUS, REPRO_SPAWN_OFFSET,
  HERBIVORE_REPRO_THRESHOLD, HERBIVORE_REPRO_COOLDOWN, HERBIVORE_REPRO_CHANCE,
  CARNIVORE_REPRO_THRESHOLD, CARNIVORE_REPRO_COOLDOWN, CARNIVORE_REPRO_CHANCE,
  OMNIVORE_REPRO_THRESHOLD, OMNIVORE_REPRO_COOLDOWN, OMNIVORE_REPRO_CHANCE,
} from '../constants'
import { calculateCreatureStats } from './creatureFactory'
import { getRelation, ALLY_AT, RELATION_MATING } from './relations'
import { CULTURE_BIRTH } from './culture'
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

  it('founds a clan for the child of two allied clans', () => {
    const a = adult('HERBIVORE', { id: 'a', clanId: 'clan-a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100, clanId: 'clan-b' })
    const world = makeWorld([a, b])
    world.clans = [
      { id: 'clan-a', name: 'A', color: '#fff', foundedAt: 0 },
      { id: 'clan-b', name: 'B', color: '#fff', foundedAt: 0 },
    ]
    world.relations = [{ a: 'clan-a', b: 'clan-b', value: ALLY_AT }]

    const babies = dance(world)

    expect(babies.length).toBeGreaterThan(0)
    expect(world.clans).toHaveLength(3)
    expect(['clan-a', 'clan-b']).not.toContain(babies[0].clanId)
  })

  it('keeps the inherited clan when the parents\' clans are not allied', () => {
    const a = adult('HERBIVORE', { id: 'a', clanId: 'clan-a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100, clanId: 'clan-b' })
    const world = makeWorld([a, b])
    world.clans = [
      { id: 'clan-a', name: 'A', color: '#fff', foundedAt: 0 },
      { id: 'clan-b', name: 'B', color: '#fff', foundedAt: 0 },
    ]

    const babies = dance(world)

    expect(babies.length).toBeGreaterThan(0)
    expect(world.clans).toHaveLength(2)
    expect(['clan-a', 'clan-b']).toContain(babies[0].clanId)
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
    expect(baby.pacerPaused).toBe(false)
    expect(baby.mode).toBe('WANDER')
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

describe('reproduction contracts', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => resetRandom())

  const dt = 1 / 60
  // Young prey: counted by the predator-prey guard, never reproducing.
  const prey = (herbivores: number, omnivores = 0) => [
    ...Array.from({ length: herbivores }, (_, i) =>
      adult('HERBIVORE', { id: `prey-h${i}`, x: 300 + i * 10, y: 300, age: 1 })),
    ...Array.from({ length: omnivores }, (_, i) =>
      adult('OMNIVORE', { id: `prey-o${i}`, x: 320 + i * 10, y: 320, age: 1 })),
  ]

  it('pins each diet threshold, cooldown and chance', () => {
    const diets = [
      ['HERBIVORE', HERBIVORE_REPRO_THRESHOLD, HERBIVORE_REPRO_COOLDOWN, HERBIVORE_REPRO_CHANCE],
      ['CARNIVORE', CARNIVORE_REPRO_THRESHOLD, CARNIVORE_REPRO_COOLDOWN, CARNIVORE_REPRO_CHANCE],
      ['OMNIVORE', OMNIVORE_REPRO_THRESHOLD, OMNIVORE_REPRO_COOLDOWN, OMNIVORE_REPRO_CHANCE],
    ] as const

    for (const [diet, threshold, cooldown, chance] of diets) {
      setRandomFn(() => 0)
      const below = adult(diet, { id: 'below', hunger: threshold - 1 })
      expect(checkReproduction(makeWorld([below, ...prey(2)]), dt), `${diet} below threshold`).toEqual([])

      setRandomFn(() => 0)
      const at = adult(diet, { id: 'at', hunger: threshold })
      const babies = checkReproduction(makeWorld([at, ...prey(2)]), dt)
      expect(babies, `${diet} at threshold`).toHaveLength(1)
      expect(babies[0].reproductionCooldown, `${diet} cooldown`).toBe(cooldown)

      // Exactly the chance still buds; a hair above it does not.
      setRandomFn(() => chance * dt)
      expect(checkReproduction(makeWorld([adult(diet, { id: 'edge' }), ...prey(2)]), dt), `${diet} at chance`)
        .toHaveLength(1)
      setRandomFn(() => chance * dt + 1e-9)
      expect(checkReproduction(makeWorld([adult(diet, { id: 'over' }), ...prey(2)]), dt), `${diet} over chance`)
        .toEqual([])
    }
  })

  it('skips a creature at exactly zero health', () => {
    setRandomFn(() => 0)
    const dying = adult('HERBIVORE', { health: 0 })
    expect(checkReproduction(makeWorld([dying]), dt)).toEqual([])
  })

  it('allows an adult exactly at the adult age', () => {
    setRandomFn(() => 0)
    expect(checkReproduction(makeWorld([adult('HERBIVORE', { age: 30 })]), dt)).toHaveLength(1)
  })

  it('does not complete a courtship when the mate is already dead', () => {
    const dancer = adult('HERBIVORE', { id: 'a', courtshipTimer: 1, mateId: 'b' })
    const deadMate = adult('HERBIVORE', { id: 'b', health: 0, x: 1100 })
    setRandomFn(() => 1)

    checkReproduction(makeWorld([dancer, deadMate]), dt)

    expect(dancer.courtshipTimer).toBe(0)
    expect(dancer.mateId).toBeNull()
  })

  it('completes a birth on the exact frame the dance ends', () => {
    const dancer = adult('HERBIVORE', { id: 'a', courtshipTimer: dt, mateId: 'b' })
    const mate = adult('HERBIVORE', { id: 'b', x: 1100 })
    setRandomFn(() => 0.5)

    expect(checkReproduction(makeWorld([dancer, mate]), dt)).toHaveLength(1)
  })

  it('paints the heart between the parents and journals the pair', () => {
    const a = adult('HERBIVORE', { id: 'a', name: 'Ember', x: 1000, y: 900 })
    const b = adult('HERBIVORE', { id: 'b', name: 'Moss', x: 1100, y: 1000 })
    const world = makeWorld([a, b])

    dance(world)

    const heart = world.visualEffects?.find((effect) => effect.type === 'HEART')
    expect(heart?.x).toBe(1050)
    expect(heart?.y).toBe(950)
    const entry = world.journal?.find((event) => event.textKey === 'matedBirth')
    expect(entry?.type).toBe('BORN')
    expect(entry?.creatureIds).toHaveLength(1)
    // The mate that finishes first writes the line, so the order is not fixed.
    expect(String(entry?.data?.parents)).toContain('Ember')
    expect(String(entry?.data?.parents)).toContain('Moss')
    expect(world.visualEffects).toHaveLength(1)
  })

  it('keeps existing visual effects when adding a heart', () => {
    const a = adult('HERBIVORE', { id: 'a' })
    const b = adult('HERBIVORE', { id: 'b', x: 1100 })
    const world = makeWorld([a, b])
    world.visualEffects = [{ id: 'old', type: 'HEART', x: 0, y: 0, timer: 1, maxTimer: 1, seed: 0 }]

    dance(world)

    expect(world.visualEffects?.some((effect) => effect.id === 'old')).toBe(true)
  })

  it('reunites a bond only within the reunion radius', () => {
    setRandomFn(() => 1) // no budding
    const suitor = adult('HERBIVORE', { id: 'a', bondId: 'b' })
    const partner = adult('HERBIVORE', { id: 'b', x: 1400, y: 1400 })
    const world = makeWorld([suitor, partner])

    checkReproduction(world, dt)
    expect(suitor.mateId ?? null).toBeNull()

    // Exactly on the radius still counts.
    partner.x = 1000 + BOND_REUNION_RADIUS
    partner.y = 1000
    checkReproduction(world, dt)
    expect(suitor.mateId).toBe('b')
  })

  it('falls through when a bond points at a missing creature', () => {
    setRandomFn(() => 1)
    const suitor = adult('HERBIVORE', { id: 'a', bondId: 'gone' })
    const world = makeWorld([suitor])

    expect(() => checkReproduction(world, dt)).not.toThrow()
    expect(suitor.mateId ?? null).toBeNull()
  })

  it('refuses to court an ineligible mate', () => {
    setRandomFn(() => 1) // no budding
    const cases: Array<[string, Partial<Creature>]> = [
      ['a dead mate', { health: 0 }],
      ['a cooling-down mate', { reproductionCooldown: 5 }],
      ['a young mate', { age: 29 }],
      ['a hungry mate', { hunger: HERBIVORE_REPRO_THRESHOLD - 1 }],
      ['a busy mate', { mateId: 'someone' }],
      ['a dancing mate', { courtshipTimer: 1 }],
    ]
    for (const [label, over] of cases) {
      const suitor = adult('HERBIVORE', { id: 'a' })
      const other = adult('HERBIVORE', { id: 'b', x: 1100, ...over })
      // Only the suitor acts; the candidate is visible through the grid, so the
      // candidate cannot court back and the guard under test is the only actor.
      const world = makeWorld([suitor])
      world.scratchpad.spatialGrid.insertCreature(other)

      checkReproduction(world, dt)

      expect(suitor.mateId ?? null, label).toBeNull()
    }
  })

  it('courts a mate exactly at the eligibility boundaries', () => {
    setRandomFn(() => 1)
    const suitor = adult('HERBIVORE', { id: 'a' })
    const other = adult('HERBIVORE', {
      id: 'b', x: 1100, age: 30, hunger: HERBIVORE_REPRO_THRESHOLD,
    })
    const world = makeWorld([suitor, other])

    checkReproduction(world, dt)

    expect(suitor.mateId).toBe('b')
  })

  it('spawns offset from the parent and clamps at the far edge', () => {
    setRandomFn(() => 0.5) // no mutation
    const parent = adult('HERBIVORE', { x: 1000, y: 1000, direction: { vx: 1, vy: 1 } })
    const baby = spawnBaby(parent, 2000, 2000, 5)
    expect(baby.x).toBe(1000 + REPRO_SPAWN_OFFSET)
    expect(baby.y).toBe(1000 + REPRO_SPAWN_OFFSET)

    const edge = adult('HERBIVORE', { x: 1995, y: 995, direction: { vx: 1, vy: 1 } })
    const clipped = spawnBaby(edge, 2000, 1000, 5)
    expect(clipped.x).toBe(1990)
    expect(clipped.y).toBe(990)
  })

  it('mutates stats at the random extremes', () => {
    const parent = adult('HERBIVORE')
    setRandomFn(() => 0)
    const low = spawnBaby(parent, 2000, 1000, 5)
    expect(low.baseStats.speed).toBeCloseTo(parent.baseStats.speed * 0.95)
    expect(low.hueShift).toBe(345) // 0 hue - 15, wrapped

    setRandomFn(() => 1)
    const high = spawnBaby(adult('HERBIVORE', { hueShift: 150 }), 2000, 1000, 5)
    expect(high.hueShift).toBe(165)
  })

  it('needs two different clans to warm relations', () => {
    const same = makeWorld([
      adult('HERBIVORE', { id: 'a', clanId: 'same' }),
      adult('HERBIVORE', { id: 'b', x: 1100, clanId: 'same' }),
    ])
    dance(same)
    expect(same.relations ?? []).toEqual([])

    const oneClan = makeWorld([
      adult('HERBIVORE', { id: 'c', clanId: 'clan-a' }),
      adult('HERBIVORE', { id: 'd', x: 1100 }),
    ])
    dance(oneClan)
    expect(oneClan.relations ?? []).toEqual([])
  })

  it('moves a newborn to its clan nest and credits clan culture', () => {
    const parent = adult('HERBIVORE', { id: 'p', clanId: 'c1', x: 1000, y: 1000 })
    const world = makeWorld([parent])
    world.clans = [{ id: 'c1', name: 'Ember', color: '#FF6B9E', foundedAt: 0, culture: 0 }]
    world.structures = [{
      id: 'nest', type: 'NEST', x: 2000, y: 500, clanId: 'c1',
      health: 100, maxHealth: 100, progress: 1, wood: 0,
    }]
    setRandomFn(() => 0)

    const [baby] = checkReproduction(world, dt)

    expect(Math.hypot(baby.x - 2000, baby.y - 500)).toBeCloseTo(30, 5)
    expect(world.clans[0].culture).toBe(CULTURE_BIRTH)
  })

  it('blends every inherited stat from both parents', () => {
    setRandomFn(() => 0.5) // no mutation
    const base = calculateCreatureStats('MEDIUM', 'CRAWLER', 'HERBIVORE', [])
    const mother = adult('HERBIVORE', { id: 'm' })
    const father = adult('HERBIVORE', { id: 'f' })
    mother.baseStats = {
      speed: base.speed, sightRadius: base.sight, maxHealth: base.maxHealth,
      renderScale: base.renderScale, damage: base.damage,
    }
    father.baseStats = {
      speed: base.speed * 1.5, sightRadius: base.sight * 1.5, maxHealth: base.maxHealth * 1.5,
      renderScale: base.renderScale * 1.5, damage: base.damage * 1.5,
    }

    const baby = spawnBaby(mother, 2000, 1000, 5, father)

    expect(baby.baseStats.speed).toBeCloseTo(base.speed * 1.25)
    expect(baby.baseStats.sightRadius).toBeCloseTo(base.sight * 1.25)
    expect(baby.baseStats.maxHealth).toBeCloseTo(base.maxHealth * 1.25)
    expect(baby.baseStats.renderScale).toBeCloseTo(base.renderScale * 1.25)
    expect(baby.baseStats.damage).toBeCloseTo(base.damage * 1.25)
  })

  it('averages the parents hue and bravery before mutating', () => {
    setRandomFn(() => 0.5) // hue offset 0, bravery offset 0
    const mother = adult('HERBIVORE', { id: 'm', hueShift: 100, bravery: 0.4 })
    const father = adult('HERBIVORE', { id: 'f', hueShift: 200, bravery: 0.6 })

    const baby = spawnBaby(mother, 2000, 1000, 5, father)

    expect(baby.hueShift).toBe(150)
    expect(baby.bravery).toBeCloseTo(0.5)
  })

  it('scales lifespan from the species base', () => {
    setRandomFn(() => 0)
    expect(spawnBaby(adult('HERBIVORE'), 2000, 1000, 5).maxAge).toBeCloseTo(300 * 0.8)
    setRandomFn(() => 1)
    expect(spawnBaby(adult('CARNIVORE'), 2000, 1000, 5).maxAge).toBeCloseTo(420 * 1.2)
  })

  it('starts the hop phase anywhere in the circle', () => {
    setRandomFn(() => 0.5)
    expect(spawnBaby(adult('HERBIVORE'), 2000, 1000, 5).hopPhase).toBeCloseTo(Math.PI)
  })

  it('leaves knowledge undefined when neither parent knows anything', () => {
    const baby = spawnBaby(adult('HERBIVORE'), 2000, 1000, 5, adult('HERBIVORE', { id: 'other' }))
    expect(baby.knowledge).toBeUndefined()
  })

  it('tints every baked frame under the baby id', () => {
    setRandomFn(() => 0)
    const parent = adult('HERBIVORE', {
      bakedSprites: { IDLE: 'i', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' },
    })

    const baby = spawnBaby(parent, 2000, 1000, 5)

    expect(generateTintedImage).toHaveBeenCalledWith(`${baby.id}_IDLE`, 'i', baby.hueShift)
    expect(generateTintedImage).toHaveBeenCalledWith(`${baby.id}_SLEEPING`, 's', baby.hueShift)
    expect(generateTintedImage).toHaveBeenCalledWith(`${baby.id}_EATING`, 'e', baby.hueShift)
    expect(generateTintedImage).toHaveBeenCalledWith(`${baby.id}_FIGHTING`, 'f', baby.hueShift)
  })

  it('falls back to the drawing when there are no baked sprites', () => {
    const parent = adult('HERBIVORE', { bakedSprites: undefined })
    const baby = spawnBaby(parent, 2000, 1000, 5)
    expect(generateTintedImage).toHaveBeenCalledWith(baby.id, parent.drawingData, baby.hueShift)
  })

  it('breeds carnivores only at twice their number in prey', () => {
    setRandomFn(() => 1) // no budding: read mateId instead

    // 3 prey (1 herbivore + 2 omnivores) is under the line for 2 carnivores.
    const blocked = makeWorld([
      adult('CARNIVORE', { id: 'c1' }),
      adult('CARNIVORE', { id: 'c2', x: 1100 }),
      ...prey(1, 2),
    ])
    checkReproduction(blocked, dt)
    expect(blocked.creatures[0].mateId ?? null).toBeNull()

    // 4 prey (3 herbivores + 1 omnivore) is exactly twice the pack.
    const allowed = makeWorld([
      adult('CARNIVORE', { id: 'c3' }),
      adult('CARNIVORE', { id: 'c4', x: 1100 }),
      ...prey(3, 1),
    ])
    checkReproduction(allowed, dt)
    expect(allowed.creatures[0].mateId).toBe('c4')
  })
})
