import type { Creature, Structure, WorldState } from '../types'
import { BASE_RENDER_SIZE, CAMERA_TILT, DEPTH_SCALE_FAR, DEPTH_SCALE_NEAR } from '../constants'

/**
 * hitTest.ts - one source of truth for "which creature is under the pointer".
 *
 * Hover (InteractionSystem) and tap (useTerrariumInput) used to carry separate
 * copies of this math: the tap version forgot the depth scale and picked the
 * first array hit instead of the frontmost creature, so a tap could select a
 * creature the hover highlight would never choose.
 */

/** Visual size and padded hit radius of a creature, matching drawCreature. */
export function creatureHitBox(creature: Creature, cameraZoom: number, worldHeight: number) {
  const size = BASE_RENDER_SIZE * creature.renderScale * (creature.currentScale || 1.0)
  // Same depth scale as the renderer: far creatures are drawn smaller.
  const t = Math.max(0, Math.min(1, creature.y / worldHeight))
  const depthScale = DEPTH_SCALE_FAR + (DEPTH_SCALE_NEAR - DEPTH_SCALE_FAR) * t
  const scaledSize = size * depthScale

  // Apple HIG / Material Design dictates a minimum tap target of ~48px.
  const hitRadius = Math.max(48 / cameraZoom, scaledSize / 2 + 25 / cameraZoom)
  return { scaledSize, hitRadius }
}

/** Whether a world-space point falls inside a creature's 2.5D bounding box. */
export function isCreatureAt(
  creature: Creature,
  worldX: number,
  worldY: number,
  cameraZoom: number,
  worldHeight: number,
): boolean {
  const { scaledSize, hitRadius } = creatureHitBox(creature, cameraZoom, worldHeight)

  // The sprite goes from its feet (y * CAMERA_TILT) up by scaledSize; pad all
  // four sides so the tap target is always large enough.
  const visualMouseY = worldY * CAMERA_TILT
  const bottomY = (creature.y * CAMERA_TILT) - creature.z + hitRadius
  const topY = (creature.y * CAMERA_TILT) - creature.z - scaledSize - hitRadius
  const leftX = creature.x - hitRadius
  const rightX = creature.x + hitRadius

  return worldX >= leftX && worldX <= rightX && visualMouseY >= topY && visualMouseY <= bottomY
}

/** Frontmost creature under a world-space point, or null. */
export function pickCreatureAt(world: WorldState, worldX: number, worldY: number): Creature | null {
  let best: Creature | null = null
  let highestY = -Infinity

  for (let i = world.creatures.length - 1; i >= 0; i--) {
    const creature = world.creatures[i]
    if (!isCreatureAt(creature, worldX, worldY, world.camera.zoom, world.worldHeight)) continue
    if (creature.y > highestY) {
      highestY = creature.y
      best = creature
    }
  }
  return best
}

/**
 * Whether a world-space point falls on a structure. Buildings stand on their
 * ground point and rise upward in visual space, so the box is wider below
 * (the base) than above (the roof).
 */
export function isStructureAt(
  structure: Structure,
  worldX: number,
  worldY: number,
  cameraZoom: number,
): boolean {
  const halfWidth = Math.max(28 / cameraZoom, 34)
  const height = Math.max(36 / cameraZoom, 46)
  const visualMouseY = worldY * CAMERA_TILT
  const groundY = structure.y * CAMERA_TILT

  return worldX >= structure.x - halfWidth && worldX <= structure.x + halfWidth &&
    visualMouseY >= groundY - height && visualMouseY <= groundY + 16
}

/** Frontmost structure under a world-space point, or null. */
export function pickStructureAt(world: WorldState, worldX: number, worldY: number): Structure | null {
  let best: Structure | null = null
  let highestY = -Infinity

  for (const structure of world.structures ?? []) {
    if (!isStructureAt(structure, worldX, worldY, world.camera.zoom)) continue
    if (structure.y > highestY) {
      highestY = structure.y
      best = structure
    }
  }
  return best
}
