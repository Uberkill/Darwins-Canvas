import type { Creature, WorkOrder } from '../types'
import { CAMERA_TILT } from '../constants'
import { getDepthScale } from './math2_5d'

/**
 * drawWorkIndicator - the little animation that shows what a creature is
 * doing, drawn upright at its feet (the ground tilt is undone).
 *
 * Three readable states instead of one generic tool: a swinging pick while
 * gathering, a carried bundle while hauling, a hammer while building. Purely
 * visual: it reads the transient WorkOrder and mutates nothing.
 */
export function drawWorkIndicator(
  ctx: CanvasRenderingContext2D,
  creature: Creature,
  order: WorkOrder,
  time: number,
  worldHeight = 900,
): void {
  const depthScale = getDepthScale(creature.y, worldHeight)
  ctx.save()
  ctx.translate(creature.x, creature.y * CAMERA_TILT)
  ctx.scale(1, 1 / CAMERA_TILT)

  const swing = Math.sin(time * 8)
  if (order.phase === 'HAUL') drawCarriedBundle(ctx, depthScale, time)
  else if (order.phase === 'BUILD') drawHammer(ctx, depthScale, swing)
  else drawPick(ctx, depthScale, swing, order.resource)

  ctx.restore()
}

function drawPick(ctx: CanvasRenderingContext2D, d: number, swing: number, resource: WorkOrder['resource']): void {
  const reach = 16 * d
  const headX = swing * reach * 0.6
  const headY = -reach - Math.abs(swing) * 5

  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -2)
  ctx.lineTo(headX, headY)
  ctx.stroke()

  ctx.fillStyle = resource === 'STONE' ? '#8A8D90' : '#5FA84E'
  ctx.beginPath()
  ctx.arc(headX, headY, 3.5, 0, Math.PI * 2)
  ctx.fill()

  drawDust(ctx, d, swing)
}

function drawHammer(ctx: CanvasRenderingContext2D, d: number, swing: number): void {
  const headX = swing * 6 * d
  const headY = -14 * d - Math.abs(swing) * 4

  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, -2)
  ctx.lineTo(headX, headY)
  ctx.stroke()

  ctx.fillStyle = '#FFC837'
  ctx.fillRect(headX - 5, headY - 3, 10, 6)

  drawDust(ctx, d, swing)
}

function drawCarriedBundle(ctx: CanvasRenderingContext2D, d: number, time: number): void {
  const bob = Math.sin(time * 6) * 2
  const top = -18 * d + bob

  ctx.fillStyle = '#A97B4F'
  ctx.fillRect(-7 * d, top, 14 * d, 10 * d)
  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 1.5
  ctx.strokeRect(-7 * d, top, 14 * d, 10 * d)

  // Strap over the shoulder.
  ctx.beginPath()
  ctx.moveTo(-7 * d, top + 4 * d)
  ctx.lineTo(-11 * d, -8 * d)
  ctx.stroke()
}

function drawDust(ctx: CanvasRenderingContext2D, d: number, swing: number): void {
  ctx.fillStyle = 'rgba(214, 166, 117, 0.6)'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.arc((i - 1) * 5 * d, -2 - Math.abs(swing) * 2, 1.8, 0, Math.PI * 2)
    ctx.fill()
  }
}
