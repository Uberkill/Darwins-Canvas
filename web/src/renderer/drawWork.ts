import type { Creature, WorkOrder } from '../types'
import { CAMERA_TILT } from '../constants'
import { getDepthScale } from './math2_5d'

/**
 * drawWorkIndicator - the swinging tool that shows a creature is working.
 *
 * Anchored at the creature's feet on the ground plane, then drawn upright
 * (the tilt is undone) so the tool keeps its shape. Purely visual: it reads
 * the transient WorkOrder and mutates nothing.
 */
export function drawWorkIndicator(
  ctx: CanvasRenderingContext2D,
  creature: Creature,
  order: WorkOrder,
  time: number,
  worldHeight = 900,
): void {
  const depthScale = getDepthScale(creature.y, worldHeight)
  const reach = 16 * depthScale
  const swing = Math.sin(time * 8)

  ctx.save()
  ctx.translate(creature.x, creature.y * CAMERA_TILT)
  ctx.scale(1, 1 / CAMERA_TILT)

  const headX = swing * reach * 0.6
  const headY = -reach - Math.abs(swing) * 5

  // Handle from the feet to the head.
  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -2)
  ctx.lineTo(headX, headY)
  ctx.stroke()

  // Head colour reads the resource: green wood, grey stone, yellow building.
  ctx.fillStyle = order.resource === 'STONE' ? '#8A8D90' : order.phase === 'BUILD' ? '#FFC837' : '#5FA84E'
  ctx.beginPath()
  ctx.arc(headX, headY, 3.5, 0, Math.PI * 2)
  ctx.fill()

  // Dust puffs at the strike.
  ctx.fillStyle = 'rgba(214, 166, 117, 0.6)'
  for (let i = 0; i < 3; i++) {
    const spread = (i - 1) * 5
    ctx.beginPath()
    ctx.arc(spread, -2 - Math.abs(swing) * 2, 1.8, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}
