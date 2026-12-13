import type { WorldScratchpad, WorldState } from '../types'
import { SpatialGrid } from './SpatialGrid'
import { worldRef } from './worldRef'

/**
 * timeline.ts - a short rewind buffer for the living world.
 *
 * A snapshot is a deep copy of the durable world plus the durable scratchpad
 * fields (terrain and the world rules); in-flight scratchpad state is dropped
 * by design, exactly like a reload (see docs/decisions/0007). Snapshots are
 * capped by count and by population: a huge world would otherwise hold tens of
 * megabytes per copy in memory.
 */
export const TIMELINE_INTERVAL = 5
export const TIMELINE_CAP = 6
export const TIMELINE_MAX_CREATURES = 600
export const TIMELINE_GRID_CELL = 150

interface Snapshot {
  time: number
  world: WorldState
}

export interface TimelineEntry {
  index: number
  time: number
  /** Seconds behind the newest snapshot, for the scrubber label. */
  secondsAgo: number
}

let snapshots: Snapshot[] = []
/** Index the player is looking at, or -1 while the buffer is live. */
let cursor = -1
let lastRecordedTime = -Infinity

export function resetTimeline(): void {
  snapshots = []
  cursor = -1
  lastRecordedTime = -Infinity
}

/**
 * Called once per frame; records at most one snapshot per interval while the
 * world runs forward. A rewound world keeps its buffer frozen until it resumes.
 */
export function recordTimeline(world: WorldState): void {
  if (cursor >= 0) return
  if (world.creatures.length > TIMELINE_MAX_CREATURES) return
  if (world.totalTime - lastRecordedTime < TIMELINE_INTERVAL) return
  lastRecordedTime = world.totalTime
  snapshots.push({ time: world.totalTime, world: cloneWorld(world) })
  if (snapshots.length > TIMELINE_CAP) snapshots.shift()
}

export function timelineEntries(): TimelineEntry[] {
  if (snapshots.length === 0) return []
  const newest = snapshots[snapshots.length - 1].time
  return snapshots.map((snapshot, index) => ({
    index,
    time: snapshot.time,
    secondsAgo: Math.max(0, Math.round(newest - snapshot.time)),
  }))
}

/** Restores a snapshot into the running world. Returns false for a bad index. */
export function rewindTo(index: number): boolean {
  const snapshot = snapshots[index]
  if (!snapshot) return false
  worldRef.current = cloneWorld(snapshot.world)
  cursor = index
  lastRecordedTime = snapshot.time
  return true
}

/**
 * Drops everything after `index` and lets recording continue from there - the
 * branch the player resumed on. Called when the scrubber closes.
 */
export function truncateTimeline(index: number): void {
  if (index < 0) return
  snapshots = snapshots.slice(0, index + 1)
  lastRecordedTime = snapshots[snapshots.length - 1]?.time ?? -Infinity
  cursor = -1
}

/** The scratchpad fields that are world state, not in-flight work. */
function cloneScratchpad(scratchpad: WorldScratchpad, world: WorldState): WorldScratchpad {
  return {
    deletedCreatureIds: new Set(),
    deletedPlantIds: new Set(),
    deletedStructureIds: new Set(),
    spatialGrid: new SpatialGrid(world.worldWidth, world.worldHeight, TIMELINE_GRID_CELL),
    terrain: scratchpad.terrain ? new Uint8Array(scratchpad.terrain) : undefined,
    terrainWidth: scratchpad.terrainWidth,
    terrainHeight: scratchpad.terrainHeight,
    // World rules survive a rewind; timers, work orders, war parties and the
    // experiment in flight are rebuilt from the world.
    immigrationDisabled: scratchpad.immigrationDisabled,
    eventsDisabled: scratchpad.eventsDisabled,
    scenarioSubjectId: scratchpad.scenarioSubjectId,
  }
}

export function cloneWorld(world: WorldState): WorldState {
  const { scratchpad, ...durable } = world
  const copy = structuredClone(durable) as WorldState
  copy.scratchpad = cloneScratchpad(scratchpad, world)
  // The terrain bake may be stale after a rewind.
  copy.flags = { ...copy.flags, boundsChanged: false, terrainChanged: true }
  return copy
}
