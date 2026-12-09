import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('./audioEngine', () => ({
  audio: {
    playLevelUp: vi.fn(),
    playCreatureEvent: vi.fn(),
    playBGM: vi.fn(),
    stopBGM: vi.fn(),
    init: vi.fn(),
    updateTimeOfDay: vi.fn(),
  }
}))

import { simulate } from './simulate'
import { LifeSystem } from './systems/LifeSystem'
import { perceive } from './ai/perception'
import { SpatialGrid } from './SpatialGrid'
import { setRandomFn } from './random'
import { getTerrainAt } from './terrainQuery'
import { TERRAIN_CELL_SIZE } from './worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'
import type { Creature, WorldState } from '../types'

/**
 * Regression tests for creatures that used to oscillate at a shoreline:
 * they waded after a target standing in water, the water escape turned them
 * around, they stepped out, re-acquired it and waded back in until exhaustion.
 */

const GRID = 10 // cells per side
const CELL = TERRAIN_CELL_SIZE
const SIZE = GRID * CELL

let _seed = 0
function seededRandom() {
  _seed = (_seed * 1664525 + 1013904223) % 4294967296
  return _seed / 4294967296
}

/** Land everywhere except a lake covering cells 3..4 horizontally, 3..6 vertically. */
function makeLakeWorld(creatures: Creature[] = []): WorldState {
  const terrain = new Uint8Array(GRID * GRID).fill(2)
  for (let y = 3; y <= 6; y++) {
    for (let x = 3; x <= 4; x++) terrain[y * GRID + x] = 0
  }

  const world = createMockWorld({
    creatures,
    worldWidth: SIZE,
    worldHeight: SIZE,
    camera: { x: SIZE / 2, y: SIZE / 2, zoom: 1 },
  })
  world.scratchpad.terrain = terrain
  world.scratchpad.terrainWidth = GRID
  world.scratchpad.terrainHeight = GRID
  world.scratchpad.spatialGrid = new SpatialGrid(SIZE, SIZE, 150)
  for (const c of creatures) world.scratchpad.spatialGrid.insertCreature(c)
  return world
}

describe('water escape', () => {
  beforeEach(() => {
    _seed = 12345
    setRandomFn(seededRandom)
  })

  afterEach(() => {
    setRandomFn(Math.random)
  })

  it('perceives prey in water only when it can cross water', () => {
    const prey = createMockCreature({
      x: 450, y: 450, diet: 'HERBIVORE', movement: 'HOPPER', hopPauseTimer: 1e9,
    })
    const crawler = createMockCreature({ x: 250, y: 450, diet: 'CARNIVORE', movement: 'CRAWLER', hunger: 30 })
    const hopper = createMockCreature({ x: 250, y: 450, diet: 'CARNIVORE', movement: 'HOPPER', hunger: 30 })
    const world = makeLakeWorld([prey, crawler, hopper])

    expect(perceive(crawler, world, 0.5).targetId).not.toBe(prey.id)
    expect(perceive(hopper, world, 0.5).targetId).toBe(prey.id)
  })

  it('a drowning creature does not burn stamina', () => {
    const c = createMockCreature({ x: 450, y: 450, movement: 'CRAWLER', stamina: 50, behavior: 'FLEEING' })
    const world = makeLakeWorld([c])

    LifeSystem.update(world, 1, 1.0)

    expect(c.stamina).toBeGreaterThan(50)
    expect(c.health).toBeLessThan(c.maxHealth) // still takes drowning damage
  })

  it('a carnivore does not wade after prey it cannot reach without crossing water', () => {
    // Prey in the middle of the lake (endpoint check) and on the far shore
    // (path check): both used to drag the hunter into the water.
    const preyInWater = createMockCreature({
      x: 400, y: 450, diet: 'HERBIVORE', movement: 'HOPPER', hopPauseTimer: 1e9,
      reproductionCooldown: 1e9,
    })
    const preyAcrossLake = createMockCreature({
      x: 550, y: 450, diet: 'HERBIVORE', movement: 'HOPPER', hopPauseTimer: 1e9,
      reproductionCooldown: 1e9,
    })
    const hunter = createMockCreature({
      x: 250, y: 450, diet: 'CARNIVORE', movement: 'CRAWLER', hunger: 30,
      reproductionCooldown: 1e9,
    })
    const world = makeLakeWorld([preyInWater, preyAcrossLake, hunter])
    world.scratchpad.immigrationDisabled = true

    const dt = 1 / 30
    let waterTicks = 0
    let chasedUnreachable = false
    for (let i = 0; i < 300; i++) {
      simulate(world, dt)
      const alive = world.creatures.find((c) => c.id === hunter.id)
      if (!alive) break
      if (getTerrainAt(world, alive.x, alive.y) === 0) waterTicks++
      if (alive.targetId === preyInWater.id || alive.targetId === preyAcrossLake.id) chasedUnreachable = true
    }

    expect(chasedUnreachable).toBe(false)
    // Without the fix the hunter lives at the shoreline, splashing in and out.
    expect(waterTicks).toBe(0)
  })
})
