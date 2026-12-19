import type { WorldState } from '../types'
import { CAMERA_TILT } from '../constants'
import { TERRAIN_CELL_SIZE } from '../engine/worldRef'
import { cameraViewport, mapTransform, worldToMapPoint } from './worldMap'
import { dietColor } from './palette'
import { contestedClanIds, settlementClaims } from '../engine/claims'

export const MAP_TERRAIN_COLORS: Record<number, string> = {
  0: '#4CA8D1', // water
  1: '#D6A675', // dirt
  2: '#84C270', // grass
  3: '#979A9E', // rock
  4: '#2F6B3A', // thicket
}

/**
 * Paints the whole world into a canvas: terrain, then plants, creatures and
 * the camera's viewport. Pure w.r.t. the world it receives (it only reads),
 * kept out of the component so it is testable with the shared fake context.
 */
export function drawWorldMap(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  colorBlindSafe = false,
): void {
  const transform = mapTransform(world.worldWidth, world.worldHeight * CAMERA_TILT, width, height)

  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#FFF6E5'
  ctx.fillRect(0, 0, width, height)

  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight
  if (terrain && tw && th) {
    const cellW = TERRAIN_CELL_SIZE * transform.scale + 1
    const cellH = TERRAIN_CELL_SIZE * CAMERA_TILT * transform.scale + 1
    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const point = worldToMapPoint(transform, x * TERRAIN_CELL_SIZE, y * TERRAIN_CELL_SIZE * CAMERA_TILT)
        ctx.fillStyle = MAP_TERRAIN_COLORS[terrain[y * tw + x]] ?? '#D6A675'
        ctx.fillRect(point.x, point.y, cellW, cellH)
      }
    }
  }

  for (const plant of world.plants) {
    const point = worldToMapPoint(transform, plant.x, plant.y * CAMERA_TILT)
    ctx.fillStyle = plant.type === 'MEAT' ? '#B06A4A' : '#5FA84E'
    ctx.fillRect(point.x, point.y, 1.5, 1.5)
  }

  const clanColors = new Map((world.clans ?? []).map((clan) => [clan.id, clan.color]))
  const contested = contestedClanIds(world)
  for (const claim of settlementClaims(world)) {
    const color = clanColors.get(claim.clanId)
    if (!color) continue
    const point = worldToMapPoint(transform, claim.x, claim.y * CAMERA_TILT)
    ctx.globalAlpha = 0.15
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(
      point.x, point.y,
      claim.radius * transform.scale,
      claim.radius * CAMERA_TILT * transform.scale,
      0, 0, Math.PI * 2,
    )
    ctx.fill()
    ctx.globalAlpha = 1
    if (contested.has(claim.clanId)) {
      // Contested border: dashed warning outline over the territory wash.
      ctx.strokeStyle = '#E05555'
      ctx.lineWidth = 1.5
      ctx.setLineDash([4, 3])
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  for (const structure of world.structures ?? []) {
    const point = worldToMapPoint(transform, structure.x, structure.y * CAMERA_TILT)
    ctx.fillStyle = structure.progress >= 1 ? '#8A6A45' : 'rgba(74, 59, 50, 0.5)'
    ctx.fillRect(point.x - 2, point.y - 2, 4, 4)
  }

  for (const creature of world.creatures) {
    const point = worldToMapPoint(transform, creature.x, creature.y * CAMERA_TILT)
    ctx.beginPath()
    ctx.fillStyle = dietColor(creature.diet, colorBlindSafe)
    ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }

  const view = cameraViewport(world.camera.x, world.camera.y, world.camera.zoom, viewportWidth, viewportHeight)
  const topLeft = worldToMapPoint(transform, view.x, view.y)
  const w = Math.max(2, view.w * transform.scale)
  const h = Math.max(2, view.h * transform.scale)
  ctx.strokeStyle = 'rgba(74, 59, 50, 0.9)'
  ctx.lineWidth = 2
  ctx.strokeRect(topLeft.x, topLeft.y, w, h)
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 1
  ctx.strokeRect(topLeft.x + 1, topLeft.y + 1, Math.max(0, w - 2), Math.max(0, h - 2))
}
