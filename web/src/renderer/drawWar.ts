import type { Creature } from '../types'
import { CAMERA_TILT } from '../constants'
import { getDepthScale } from './math2_5d'

/**
 * drawWarIndicator - a war banner over a creature marching in a war party.
 *
 * Drawn upright (the ground tilt is undone) above the creature's head: a pole,
 * a clan-coloured pennant and crossed blades beneath it. Purely visual - it
 * reads the transient scratchpad order and mutates nothing.
 */
export function drawWarIndicator(
  ctx: CanvasRenderingContext2D,
  creature: Creature,
  clanColor: string,
  worldHeight = 900,
): void {
  const depthScale = getDepthScale(creature.y, worldHeight)
  ctx.save()
  ctx.translate(creature.x, creature.y * CAMERA_TILT)
  ctx.scale(1, 1 / CAMERA_TILT)

  const top = -36 * depthScale
  ctx.strokeStyle = '#4A3B32'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -12 * depthScale)
  ctx.lineTo(0, top)
  ctx.stroke()

  ctx.fillStyle = clanColor
  ctx.beginPath()
  ctx.moveTo(0, top)
  ctx.lineTo(13 * depthScale, top + 4 * depthScale)
  ctx.lineTo(0, top + 8 * depthScale)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(74, 59, 50, 0.7)'
  ctx.lineWidth = 1
  ctx.stroke()

  // Crossed blades under the flag: war, not just clan.
  const blade = 6 * depthScale
  const y = -14 * depthScale
  ctx.strokeStyle = '#E05555'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-blade, y - blade)
  ctx.lineTo(blade, y + blade)
  ctx.moveTo(blade, y - blade)
  ctx.lineTo(-blade, y + blade)
  ctx.stroke()

  ctx.restore()
}
