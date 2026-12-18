/**
 * frameBudget.test.ts
 *
 * A p95 frame-time budget for the simulation on a busy world, so the 60fps
 * requirement is tested rather than assumed.
 *
 * Timing probes are inherently noisy, so the budget is deliberately loose -
 * it catches order-of-magnitude regressions (an accidental O(n^2) pass, a
 * per-tick allocation storm), not a 10% drift. The measurement warms the JIT
 * first, then takes the best p95 of several rounds: the full suite runs many
 * files in parallel, so a contended round measures the scheduler as much as
 * the simulation, while the least contended round approximates the real cost.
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
  },
}))

import { simulate } from './simulate'
import { buildCreature } from './creatureFactory'
import { spawnPlant, nextPlantId } from './entityManager'
import { createMockWorld } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { setRandomFn } from './random'
import type { DietType, WorldState } from '../types'

const W = 2560
const H = 1440
/** One 60fps frame is 16.67ms; the simulation should use a fraction of it. */
const FRAME_MS = 1000 / 60
const BUDGET_MS = 8
const WARMUP_TICKS = 120
const ROUNDS = 3
const MEASURED_TICKS = 120

let _seed = 0
function seededRandom() {
  _seed = (_seed * 1664525 + 1013904223) % 4294967296
  return _seed / 4294967296
}

function makeBusyWorld(): WorldState {
  const world = createMockWorld({ worldWidth: W, worldHeight: H })
  world.scratchpad.spatialGrid = new SpatialGrid(W, H, 150)

  const diets: DietType[] = ['HERBIVORE', 'CARNIVORE', 'OMNIVORE']
  for (let i = 0; i < 150; i++) {
    world.creatures.push(buildCreature({
      name: `Busy-${i}`,
      size: i % 3 === 0 ? 'LARGE' : 'MEDIUM',
      movement: (['CRAWLER', 'HOPPER', 'PACER'] as const)[i % 3],
      diet: diets[i % 3],
      drawingData: '',
      decals: [],
    }, W, H))
  }
  for (let i = 0; i < 120; i++) {
    spawnPlant(world, {
      id: nextPlantId(), type: 'PLANT',
      x: seededRandom() * W, y: seededRandom() * H,
      growthStage: 1.0, wobblePhase: 0,
    })
  }
  return world
}

function percentile(samples: number[], p: number): number {
  const sorted = [...samples].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[index]
}

describe('Frame budget', () => {
  beforeEach(() => {
    _seed = 42
    setRandomFn(seededRandom)
  })

  afterEach(() => {
    setRandomFn(Math.random)
  })

  it(`keeps the simulation's p95 tick under ${BUDGET_MS}ms on a busy world`, () => {
    const world = makeBusyWorld()
    const dt = 1 / 60

    for (let i = 0; i < WARMUP_TICKS; i++) simulate(world, dt)

    const roundP95s: number[] = []
    for (let round = 0; round < ROUNDS; round++) {
      const samples: number[] = []
      for (let i = 0; i < MEASURED_TICKS; i++) {
        const start = performance.now()
        simulate(world, dt)
        samples.push(performance.now() - start)
      }
      roundP95s.push(percentile(samples, 95))
    }

    const best = Math.min(...roundP95s)
    const rounds = roundP95s.map((value) => value.toFixed(2)).join(', ')
    expect(best, `best-of-${ROUNDS} p95 ${best.toFixed(2)}ms (rounds ${rounds}) of a ${FRAME_MS.toFixed(2)}ms frame`).toBeLessThan(BUDGET_MS)
  })
})




