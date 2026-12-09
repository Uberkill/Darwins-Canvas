import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkReproduction } from './reproduction'
import { createMockWorld, createMockCreature } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { setRandomFn, resetRandom } from './random'
import { COURTSHIP_DURATION } from '../constants'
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
