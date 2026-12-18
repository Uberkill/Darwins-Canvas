/**
 * goldenMaster.test.ts
 *
 * Pins the exact outcome of a seeded starter world against recorded digests.
 *
 * The soak suite proves two fresh runs agree with each other; this proves the
 * run still matches the recorded reference after a refactor. A digest change is
 * not automatically a bug - but it must be intended. When it is, update the
 * constants below and note the behaviour change in the CHANGELOG.
 *
 * Two scenarios run from the same seeded world: a short one (10 s / 30 s) that
 * pins core ecosystem motion, and a long one (2 min / 5 min) that pins
 * civilization growth (clan culture, settlement sites, structure progress).
 * Every source of nondeterminism is pinned: the session PRNG is seeded and
 * entity ids come from a counter, not crypto.randomUUID.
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
import { seedStarterWorld } from './starterWorld'
import { createMockWorld } from '../test/factories'
import { initializeTerrain } from './worldRef'
import { seedSession, resetRandom } from './random'
import { AnalyticsSystem } from './systems/AnalyticsSystem'
import { JournalSystem } from './systems/JournalSystem'
import type { WorldState } from '../types'

const W = 2560
const H = 1440
const DT = 1 / 60
const SEED = 0xDA2A1
const ONE_MINUTE = 60 * 60

/**
 * Recorded references (labelled world fingerprint). Update only for an
 * intended behaviour change - a refactor must reproduce them exactly.
 */
const GOLDEN = {
  starter10s: 'c=2386ec59 p=872a2c91 s=9ffe492b k=49612196 j=811c9dc5 a=10',
  starter30s: 'c=7055f82f p=fe6b508c s=55a4cde2 k=914405f4 j=811c9dc5 a=30',
  civ2m: 'c=a0b8d436 p=571899e4 s=1834e1c7 k=5cf50629 j=f239718e a=120',
  civ5m: 'c=549e7f1d p=8323ab59 s=fd038b60 k=f5f28ede j=007cd687 a=300',
}

function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/**
 * Order-sensitive hash of everything the simulation moves, split into labelled
 * segments so a failure localises the drift: c=creatures, p=flora,
 * s=structures, k=clans, j=journal, a=analytics.
 *
 * Entity ids are excluded on purpose: they are random UUIDs in production, and
 * the audit's id-order bug proved the sim must not depend on their values.
 */
function fingerprint(world: WorldState): string {
  const creatures: string[] = []
  const flora: string[] = []
  const structures: string[] = []
  const clans: string[] = []
  const journal: string[] = []

  creatures.push(`t:${world.totalTime.toFixed(4)}`, `w:${world.weather}:${world.timeOfDay.toFixed(4)}`)
  for (const c of world.creatures) {
    creatures.push([
      c.diet, c.movement, c.size,
      c.x.toFixed(3), c.y.toFixed(3), c.z.toFixed(3),
      c.health.toFixed(3), c.hunger.toFixed(3), c.age.toFixed(3),
      c.generation, c.behavior, c.level,
    ].join(':'))
  }
  for (const p of world.plants) {
    flora.push(`${p.type ?? 'PLANT'}:${p.x.toFixed(3)}:${p.y.toFixed(3)}`)
  }
  for (const s of world.structures ?? []) {
    structures.push(`${s.type}:${s.x.toFixed(2)}:${s.y.toFixed(2)}:${s.progress.toFixed(3)}`)
  }
  for (const clan of world.clans ?? []) {
    clans.push(`${clan.name}:${(clan.culture ?? 0).toFixed(2)}:${clan.discovered?.length ?? 0}`)
  }
  for (const entry of world.journal ?? []) {
    journal.push(`${entry.type}:${entry.textKey}`)
  }

  return [
    `c=${fnv1a(creatures.join('|'))}`,
    `p=${fnv1a(flora.join('|'))}`,
    `s=${fnv1a(structures.join('|'))}`,
    `k=${fnv1a(clans.join('|'))}`,
    `j=${fnv1a(journal.join('|'))}`,
    `a=${world.analytics.history.length}`,
  ].join(' ')
}

describe('Golden master: seeded starter world', () => {
  let uuid = 0

  beforeEach(() => {
    uuid = 0
    seedSession(SEED)
    vi.spyOn(crypto, 'randomUUID').mockImplementation(
      () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, '0')}` as ReturnType<Crypto['randomUUID']>,
    )
  })

  afterEach(() => {
    resetRandom()
    vi.restoreAllMocks()
  })

  function createGoldenWorld(): WorldState {
    const world = createMockWorld({ worldWidth: W, worldHeight: H })
    initializeTerrain(world)
    seedStarterWorld(world)
    return world
  }

  /** Runs the frame pipeline and returns the fingerprint at each checkpoint. */
  function runTicks(world: WorldState, ticks: number, checkpoints: number[]): Record<number, string> {
    const wanted = new Set(checkpoints)
    const digests: Record<number, string> = {}
    for (let tick = 1; tick <= ticks; tick++) {
      simulate(world, DT)
      AnalyticsSystem.update(world, DT)
      JournalSystem.update(world, DT)
      if (wanted.has(tick)) digests[tick] = fingerprint(world)
    }
    return digests
  }

  it('reproduces the recorded world at 10 s and 30 s', () => {
    const digests = runTicks(createGoldenWorld(), 30 * 60, [10 * 60, 30 * 60])
    expect(digests[10 * 60], 'digest at 10 s changed - update GOLDEN only if intended').toBe(GOLDEN.starter10s)
    expect(digests[30 * 60], 'digest at 30 s changed - update GOLDEN only if intended').toBe(GOLDEN.starter30s)
  })

  it('reproduces the recorded civilization growth at 2 and 5 minutes', () => {
    const digests = runTicks(createGoldenWorld(), 5 * ONE_MINUTE, [2 * ONE_MINUTE, 5 * ONE_MINUTE])
    expect(digests[2 * ONE_MINUTE], 'digest at 2 min changed - update GOLDEN only if intended').toBe(GOLDEN.civ2m)
    expect(digests[5 * ONE_MINUTE], 'digest at 5 min changed - update GOLDEN only if intended').toBe(GOLDEN.civ5m)
  })
})


