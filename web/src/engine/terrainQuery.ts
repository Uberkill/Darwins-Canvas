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
  maxRadius = 6,
): { vx: number; vy: number } | null {
  if (getTerrainAt(world, x, y) !== WATER) return null

  const terrain = world.scratchpad.terrain as Uint8Array
  const tw = world.scratchpad.terrainWidth as number
  const th = world.scratchpad.terrainHeight as number
  const originX = Math.floor(x / TERRAIN_CELL_SIZE)
  const originY = Math.floor(y / TERRAIN_CELL_SIZE)

  let bestX = -1
  let bestY = -1
  let bestDistSq = Infinity

  for (let r = 1; r <= maxRadius; r++) {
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
