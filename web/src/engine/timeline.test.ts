import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMockCreature, createMockWorld } from '../test/factories'
import { worldRef } from './worldRef'
import { SpatialGrid } from './SpatialGrid'
import {
  recordTimeline, resetTimeline, rewindTo, timelineEntries, truncateTimeline,
  TIMELINE_CAP, TIMELINE_INTERVAL, TIMELINE_MAX_CREATURES,
} from './timeline'

describe('timeline', () => {
  const original = worldRef.current

  beforeEach(() => {
    worldRef.current = createMockWorld()
    resetTimeline()
  })

  afterEach(() => {
    worldRef.current = original
    resetTimeline()
  })

  const run = (seconds: number) => {
    worldRef.current.totalTime = 0
    recordTimeline(worldRef.current) // the buffer's first frame records immediately
    for (let i = 1; i <= seconds; i++) {
      worldRef.current.totalTime = i
      recordTimeline(worldRef.current)
    }
  }

  it('records at the interval, not every frame', () => {
    run(TIMELINE_INTERVAL * 3)
    // The first frame records immediately, then one per interval.
    expect(timelineEntries().length).toBe(4)
  })

  it('keeps only the newest snapshots', () => {
    run(TIMELINE_INTERVAL * (TIMELINE_CAP + 4))
    const entries = timelineEntries()
    expect(entries).toHaveLength(TIMELINE_CAP)
    expect(entries[entries.length - 1].time).toBe(TIMELINE_INTERVAL * (TIMELINE_CAP + 4))
    expect(entries[entries.length - 1].secondsAgo).toBe(0)
    expect(entries[0].secondsAgo).toBe(TIMELINE_INTERVAL * (TIMELINE_CAP - 1))
  })

  it('stays off in worlds too large to copy cheaply', () => {
    worldRef.current.creatures = Array.from({ length: TIMELINE_MAX_CREATURES + 1 }, () => createMockCreature())
    run(10)
    expect(timelineEntries()).toEqual([])
  })

  it('restores the durable world and drops in-flight scratchpad state', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'kept' })]
    worldRef.current.devotion = { faith: 12, fear: 3 }
    worldRef.current.scratchpad.terrain = new Uint8Array([4, 0, 2])
    worldRef.current.scratchpad.terrainWidth = 3
    worldRef.current.scratchpad.terrainHeight = 1
    worldRef.current.scratchpad.immigrationDisabled = true
    worldRef.current.scratchpad.warParties = new Map([['c1', { targetClanId: 'enemy' }]])
    worldRef.current.totalTime = 5
    recordTimeline(worldRef.current)

    // Diverge: population wiped, devotion spent, a war ended, terrain changed.
    worldRef.current.creatures = []
    worldRef.current.devotion = { faith: 0, fear: 0 }
    worldRef.current.scratchpad.terrain = new Uint8Array([1])
    worldRef.current.scratchpad.immigrationDisabled = false
    worldRef.current.scratchpad.warParties?.clear()
    worldRef.current.totalTime = 400

    expect(rewindTo(0)).toBe(true)

    const restored = worldRef.current
    expect(restored.totalTime).toBe(5)
    expect(restored.creatures.map((creature) => creature.id)).toEqual(['kept'])
    expect(restored.devotion).toEqual({ faith: 12, fear: 3 })
    expect(Array.from(restored.scratchpad.terrain ?? [])).toEqual([4, 0, 2])
    expect(restored.scratchpad.terrainWidth).toBe(3)
    // A world rule survives; the in-flight war does not.
    expect(restored.scratchpad.immigrationDisabled).toBe(true)
    expect(restored.scratchpad.warParties).toBeUndefined()
    // A real SpatialGrid, not a structured-clone of one.
    expect(restored.scratchpad.spatialGrid).toBeInstanceOf(SpatialGrid)
    expect(restored.flags.terrainChanged).toBe(true)
  })

  it('does not mutate the snapshot when the restored world changes', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'one' })]
    worldRef.current.totalTime = 5
    recordTimeline(worldRef.current)

    rewindTo(0)
    worldRef.current.creatures.pop()
    rewindTo(0)

    expect(worldRef.current.creatures).toHaveLength(1)
  })

  it('freezes recording while rewound, and truncates on resume', () => {
    run(TIMELINE_INTERVAL * 4) // 5 snapshots
    expect(timelineEntries()).toHaveLength(5)

    rewindTo(1)
    run(TIMELINE_INTERVAL * 6) // ignored while rewound
    expect(timelineEntries()).toHaveLength(5)

    truncateTimeline(1)
    expect(timelineEntries()).toHaveLength(2)

    worldRef.current.totalTime = TIMELINE_INTERVAL * 5
    recordTimeline(worldRef.current)
    expect(timelineEntries()).toHaveLength(3)
  })

  it('rejects a bad index and resets cleanly', () => {
    expect(rewindTo(3)).toBe(false)
    run(TIMELINE_INTERVAL)
    resetTimeline()
    expect(timelineEntries()).toEqual([])
  })
})
