import type { Structure } from '../types'
import { CAMERA_TILT } from '../constants'
import { getDepthScale } from './math2_5d'

/**
 * drawStructure - settlement buildings in the same 2.5D plane as creatures.
 *
 * A site under construction is a translucent footprint with a progress bar;
 * a finished nest is a stack of twig rings. Everything is anchored at the
 * structure's feet so the shared depth sort stays correct.
 */
export function drawStructure(
  ctx: CanvasRenderingContext2D,
  structure: Structure,
  worldHeight: number = 900,
): void {
  const depthScale = getDepthScale(structure.y, worldHeight)
  ctx.save()
  ctx.translate(structure.x, structure.y * CAMERA_TILT)
  ctx.scale(1, CAMERA_TILT)

  if (structure.progress < 1) {
    ctx.beginPath()
    ctx.ellipse(0, 0, 26 * depthScale, 18 * depthScale, 0, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(74, 59, 50, 0.55)'
    ctx.lineWidth = 2
    ctx.stroke()

    // The bar is drawn in visual space: divide by the tilt to undo the squash.
    const barWidth = 44 * depthScale
    const barY = -34 / CAMERA_TILT
    const barHeight = 6 / CAMERA_TILT
    ctx.fillStyle = 'rgba(74, 59, 50, 0.25)'
    ctx.fillRect(-barWidth / 2, barY, barWidth, barHeight)
    ctx.fillStyle = '#00D8A1'
    ctx.fillRect(-barWidth / 2, barY, barWidth * structure.progress, barHeight)
  } else {
    ctx.beginPath()
    ctx.ellipse(0, 0, 30 * depthScale, 20 * depthScale, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#A97B4F'
    ctx.fill()
    ctx.strokeStyle = '#6B4A2B'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.beginPath()
    ctx.ellipse(0, -4 * depthScale, 18 * depthScale, 11 * depthScale, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#7A5634'
    ctx.fill()
  }

  ctx.restore()
}
