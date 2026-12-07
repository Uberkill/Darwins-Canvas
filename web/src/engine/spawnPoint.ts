import type { WorldState } from '../types'
import { TERRAIN_CELL_SIZE } from './worldRef'
import { random } from './random'

/**
 * spawnPoint.ts — picks a safe location for newly arriving creatures.
 *
 * Immigration used to drop migrants exactly on the map edge (x = 0 or
 * x = worldWidth). On water-edged maps (Pangaea, Archipelago, Great Lakes)
 * that is open ocean, so Crawlers/Pacers drowned at 5 HP/s before they could
 * reach land. This module finds a non-water cell instead.
 */

const EDGE_MARGIN = 60
const MAX_RANDOM_ATTEMPTS = 40

/** Terrain value 0 is water (see TERRAIN_SYSTEM_ARCHITECTURE.md). */
const WATER = 0

export function findLandSpawnPoint(world: WorldState): { x: number; y: number } {
  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight

  const maxX = Math.max(EDGE_MARGIN, world.worldWidth - EDGE_MARGIN)
  const maxY = Math.max(EDGE_MARGIN, world.worldHeight - EDGE_MARGIN)

  if (terrain && tw && th) {
    // Fast path: random sampling usually hits land within a few attempts.
    for (let attempt = 0; attempt < MAX_RANDOM_ATTEMPTS; attempt++) {
      const x = EDGE_MARGIN + random() * (maxX - EDGE_MARGIN)
      const y = EDGE_MARGIN + random() * (maxY - EDGE_MARGIN)
      const px = Math.floor(x / TERRAIN_CELL_SIZE)
      const py = Math.floor(y / TERRAIN_CELL_SIZE)
      if (px >= 0 && px < tw && py >= 0 && py < th && terrain[py * tw + px] !== WATER) {
        return { x, y }
      }
    }

    // Slow path: the map is mostly water, scan for any land cell.
    for (let py = 0; py < th; py++) {
      for (let px = 0; px < tw; px++) {
        if (terrain[py * tw + px] !== WATER) {
          return {
            x: Math.min(maxX, (px + 0.5) * TERRAIN_CELL_SIZE),
            y: Math.min(maxY, (py + 0.5) * TERRAIN_CELL_SIZE),
          }
        }
      }
    }
  }

  // No terrain data (legacy save) or the map is entirely water: fall back to
  // the center. There is nowhere strictly safe, so this keeps old behavior.
  return { x: world.worldWidth / 2, y: world.worldHeight / 2 }
}
