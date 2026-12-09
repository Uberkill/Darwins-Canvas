/**
 * soak.simulation.test.ts
 *
 * Long-running seeded simulations that assert engine invariants continuously.
 * These catch slow corruption (NaN storms, entity leaks, out-of-bounds drift,
 * cap violations) that short unit tests never reach.
 */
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
import { buildCreature } from './creatureFactory'
import { spawnPlant, nextPlantId } from './entityManager'
import { createMockWorld } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { setRandomFn } from './random'
import type { WorldState } from '../types'
import { getGlobalPopulationCap, getPlantCap } from '../constants'

const W = 2560
const H = 1440

let _seed = 0
function seededRandom() {
  _seed = (_seed * 1664525 + 1013904223) % 4294967296
  return _seed / 4294967296
}

function makeWorld(): WorldState {
  const world = createMockWorld({ worldWidth: W, worldHeight: H })
  world.scratchpad.spatialGrid = new SpatialGrid(W, H, 150)
  return world
}

function addCreatures(world: WorldState, diet: 'HERBIVORE' | 'CARNIVORE' | 'OMNIVORE', count: number) {
  for (let i = 0; i < count; i++) {
    world.creatures.push(buildCreature(
      { name: `${diet}-${i}`, size: 'MEDIUM', movement: 'CRAWLER', diet, drawingData: '', decals: [] },
      W, H
    ))
  }
}

function seedPlants(world: WorldState, count: number) {
  for (let i = 0; i < count; i++) {
    spawnPlant(world, {
      id: nextPlantId(), type: 'PLANT',
      x: seededRandom() * W, y: seededRandom() * H,
      growthStage: 1.0, wobblePhase: 0,
    })
  }
}

/** Mirrors the async immigration drainer that lives in useGameLoop. */
function drainImmigrationQueue(world: WorldState) {
  const pending = world.scratchpad.pendingImmigrations
  if (!pending || pending.length === 0) return
  const diets = [...pending]
  world.scratchpad.pendingImmigrations = []
  for (const diet of diets) {
    world.creatures.push(buildCreature(
      { name: `Migrant-${diet}`, size: 'MEDIUM', movement: 'CRAWLER', diet, drawingData: '', decals: [] },
      W, H
    ))
  }
}

function assertInvariants(world: WorldState, context: string) {
  expect(Number.isFinite(world.totalTime), `${context}: totalTime finite`).toBe(true)
  expect(world.analytics.history.length, `${context}: analytics capped`).toBeLessThanOrEqual(3600)
  expect(world.creatures.length, `${context}: global cap`).toBeLessThanOrEqual(getGlobalPopulationCap(W, H))
  expect(world.scratchpad.deletedCreatureIds.size, `${context}: creature tombstones flushed`).toBe(0)
  expect(world.scratchpad.deletedPlantIds.size, `${context}: plant tombstones flushed`).toBe(0)

  const creatureIds = new Set<string>()
  for (const c of world.creatures) {
    expect(creatureIds.has(c.id), `${context}: duplicate creature id ${c.id}`).toBe(false)
    creatureIds.add(c.id)

    for (const field of ['x', 'y', 'z', 'health', 'hunger', 'age', 'speed', 'damage', 'maxHealth', 'stamina', 'maxStamina', 'currentScale', 'level', 'generation'] as const) {
      expect(Number.isFinite(c[field]), `${context}: ${c.id}.${field} = ${c[field]}`).toBe(true)
    }

    expect(c.x, `${context}: ${c.id}.x in bounds`).toBeGreaterThanOrEqual(-1)
    expect(c.x, `${context}: ${c.id}.x in bounds`).toBeLessThanOrEqual(W + 1)
    expect(c.y, `${context}: ${c.id}.y in bounds`).toBeGreaterThanOrEqual(-1)
    expect(c.y, `${context}: ${c.id}.y in bounds`).toBeLessThanOrEqual(H + 1)
    expect(c.z, `${context}: ${c.id}.z non-negative`).toBeGreaterThanOrEqual(0)
    expect(c.health, `${context}: ${c.id} alive`).toBeGreaterThan(0)
    expect(c.maxHealth, `${context}: ${c.id}.maxHealth positive`).toBeGreaterThan(0)
    expect(c.hunger, `${context}: ${c.id}.hunger capped`).toBeLessThanOrEqual(100.0001)
  }

  const plantIds = new Set<string>()
  let livingPlants = 0
  for (const p of world.plants) {
    expect(plantIds.has(p.id), `${context}: duplicate plant id ${p.id}`).toBe(false)
    plantIds.add(p.id)
    expect(Number.isFinite(p.x) && Number.isFinite(p.y), `${context}: plant position finite`).toBe(true)
    expect(p.growthStage, `${context}: plant growth bounded`).toBeGreaterThanOrEqual(0)
    expect(p.growthStage, `${context}: plant growth bounded`).toBeLessThanOrEqual(1)
    if (p.type !== 'MEAT') livingPlants++
  }
  expect(livingPlants, `${context}: plant cap`).toBeLessThanOrEqual(getPlantCap(W, H))
}

describe('Soak: seeded long run', () => {
  beforeEach(() => {
    _seed = 987654321
    setRandomFn(seededRandom)
  })

  afterEach(() => {
    setRandomFn(Math.random)
  })

  it('holds every invariant for 200 simulated seconds at population pressure', () => {
    const world = makeWorld()
    addCreatures(world, 'HERBIVORE', 30)
    addCreatures(world, 'CARNIVORE', 8)
    addCreatures(world, 'OMNIVORE', 8)
    seedPlants(world, 60)

    const dt = 1 / 30
    const ticks = 6000 // 200 simulated seconds
    for (let i = 0; i < ticks; i++) {
      simulate(world, dt)
      drainImmigrationQueue(world)
      if (i % 300 === 0) assertInvariants(world, `tick ${i}`)
    }
    assertInvariants(world, 'final')
  })

  it('is deterministic for the same seed', () => {
    const run = (ticks: number) => {
      _seed = 424242
      const world = makeWorld()
      addCreatures(world, 'HERBIVORE', 10)
      addCreatures(world, 'CARNIVORE', 4)
      seedPlants(world, 40)
      for (let i = 0; i < ticks; i++) simulate(world, 1 / 30)
      return world.creatures.map(c => [c.x, c.y, c.hunger, c.health])
    }

    expect(run(600)).toEqual(run(600))
  })
})
