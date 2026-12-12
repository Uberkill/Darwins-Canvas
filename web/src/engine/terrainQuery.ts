import type { WorldState } from '../types'
import { TERRAIN_CELL_SIZE } from './worldRef'

/**
 * terrainQuery.ts - read-only terrain sampling for AI.
 *
 * The only consumer today is water escape: creatures used to wander into
 * lakes and drown with no way out, which silently removed whole species from
 * the ecosystem.
 */
const WATER = 0
const THICKET = 4

export function getTerrainAt(world: WorldState, x: number, y: number): number | null {
  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight
  if (!terrain || !tw || !th) return null

  const px = Math.floor(x / TERRAIN_CELL_SIZE)
  const py = Math.floor(y / TERRAIN_CELL_SIZE)
  if (px < 0 || px >= tw || py < 0 || py >= th) return 0
  return terrain[py * tw + px]
}

/**
 * True when the straight line from A to B crosses water.
 *
 * The AI has no pathfinding: a target on the far shore of a lake is "visible"
 * but walking straight at it means wading in, getting turned around by the
 * water escape and wading back - the shoreline oscillation. Sampling a few
 * points is enough to reject those unreachable targets. Returns false when no
 * terrain is available (legacy saves keep their old behaviour).
 */
export function isPathBlockedByWater(
  world: WorldState,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  samples: number = 5,
): boolean {
  const terrain = world.scratchpad.terrain
  if (!terrain || !world.scratchpad.terrainWidth || !world.scratchpad.terrainHeight) return false

  for (let i = 1; i <= samples; i++) {
    const t = i / (samples + 1)
    if (getTerrainAt(world, fromX + (toX - fromX) * t, fromY + (toY - fromY) * t) === WATER) {
      return true
    }
  }
  return false
}

/**
 * True when the target is hidden in a thicket from the viewer's position.
 *
 * Thickets are cover: a creature standing in one cannot be targeted by a
 * predator that is not itself in a thicket. (The roadmap's "same thicket cell"
 * is simplified to "any thicket" - one bush reads the same as another.)
 */
export function isHiddenInThicket(
  world: WorldState,
  targetX: number,
  targetY: number,
  viewerX: number,
  viewerY: number,
): boolean {
  if (getTerrainAt(world, targetX, targetY) !== THICKET) return false
  return getTerrainAt(world, viewerX, viewerY) !== THICKET
}

/**
 * Normalized direction toward the nearest non-water cell center when the
 * position sits in water, otherwise null.
 *
 * Searches outward ring by ring (cheap: usually the first ring has land), and
 * returns the closest land cell found within `maxRadius`.
 */
export function findLandDirection(
  world: WorldState,
  x: number,
  y: number,
  maxRadius = Infinity,
): { vx: number; vy: number } | null {
  if (getTerrainAt(world, x, y) !== WATER) return null

  const terrain = world.scratchpad.terrain as Uint8Array
  const tw = world.scratchpad.terrainWidth as number
  const th = world.scratchpad.terrainHeight as number
  const originX = Math.floor(x / TERRAIN_CELL_SIZE)
  const originY = Math.floor(y / TERRAIN_CELL_SIZE)

  // Nothing can be farther away than the map itself; this also keeps the
  // default (no cap) from looping forever on an all-water map.
  const limit = Math.min(maxRadius, Math.max(tw, th))

  let bestX = -1
  let bestY = -1
  let bestDistSq = Infinity

  for (let r = 1; r <= limit; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        // Only the ring itself: interior was checked at a smaller radius.
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
        const px = originX + dx
        const py = originY + dy
        if (px < 0 || px >= tw || py < 0 || py >= th) continue
        if (terrain[py * tw + px] === WATER) continue

        const cx = (px + 0.5) * TERRAIN_CELL_SIZE
        const cy = (py + 0.5) * TERRAIN_CELL_SIZE
        const distSq = (cx - x) * (cx - x) + (cy - y) * (cy - y)
        if (distSq < bestDistSq) {
          bestDistSq = distSq
          bestX = cx
          bestY = cy
        }
      }
    }
    if (bestDistSq < Infinity) break
  }

  if (bestDistSq === Infinity) return null

  const vx = bestX - x
  const vy = bestY - y
  const mag = Math.sqrt(vx * vx + vy * vy) || 1
  return { vx: vx / mag, vy: vy / mag }
}
