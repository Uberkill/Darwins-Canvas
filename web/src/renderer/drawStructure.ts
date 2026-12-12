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
  } else if (structure.type === 'NEST') {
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
  } else if (structure.type === 'FARM') {
    // Tilled plot with a few crop rows.
    ctx.fillStyle = '#8C6A45'
    ctx.fillRect(-28 * depthScale, -14 * depthScale, 56 * depthScale, 28 * depthScale)
    ctx.strokeStyle = '#5E462B'
    ctx.lineWidth = 2
    ctx.strokeRect(-28 * depthScale, -14 * depthScale, 56 * depthScale, 28 * depthScale)
    ctx.fillStyle = '#5FA84E'
    for (let row = -2; row <= 2; row++) {
      ctx.fillRect(-22 * depthScale, row * 6 * depthScale, 44 * depthScale, 2 * depthScale)
    }
  } else if (structure.type === 'HUT') {
    // Body plus a pitched roof.
    ctx.fillStyle = '#E2C79A'
    ctx.fillRect(-20 * depthScale, -18 * depthScale, 40 * depthScale, 24 * depthScale)
    ctx.strokeStyle = '#6B4A2B'
    ctx.lineWidth = 2
    ctx.strokeRect(-20 * depthScale, -18 * depthScale, 40 * depthScale, 24 * depthScale)
    ctx.beginPath()
    ctx.moveTo(-26 * depthScale, -18 * depthScale)
    ctx.lineTo(0, -38 * depthScale)
    ctx.lineTo(26 * depthScale, -18 * depthScale)
    ctx.closePath()
    ctx.fillStyle = '#B5654A'
    ctx.fill()
    ctx.stroke()
  } else if (structure.type === 'MINE') {
    // Rock mound with a dark entrance.
    ctx.beginPath()
    ctx.ellipse(0, -4 * depthScale, 26 * depthScale, 16 * depthScale, 0, Math.PI, Math.PI * 2)
    ctx.fillStyle = '#8A8D90'
    ctx.fill()
    ctx.strokeStyle = '#4A4D50'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(0, 2 * depthScale, 8 * depthScale, 6 * depthScale, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#2B2620'
    ctx.fill()
  } else if (structure.type === 'WALL') {
    // Stone rampart with brick courses.
    ctx.fillStyle = '#B9B2A6'
    ctx.fillRect(-30 * depthScale, -22 * depthScale, 60 * depthScale, 22 * depthScale)
    ctx.strokeStyle = '#6B6157'
    ctx.lineWidth = 2
    ctx.strokeRect(-30 * depthScale, -22 * depthScale, 60 * depthScale, 22 * depthScale)
    ctx.fillStyle = '#8F887D'
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const offset = row % 2 === 0 ? 0 : 10
        ctx.fillRect((-30 + col * 20 + offset) * depthScale, (-20 + row * 7) * depthScale, 16 * depthScale, 5 * depthScale)
      }
    }
  } else if (structure.type === 'SHRINE') {
    // Plinth, pillar and a glowing offering.
    ctx.fillStyle = '#D9C08F'
    ctx.fillRect(-14 * depthScale, -8 * depthScale, 28 * depthScale, 8 * depthScale)
    ctx.strokeStyle = '#6B4A2B'
    ctx.lineWidth = 2
    ctx.strokeRect(-14 * depthScale, -8 * depthScale, 28 * depthScale, 8 * depthScale)
    ctx.fillStyle = '#E2C79A'
    ctx.fillRect(-5 * depthScale, -30 * depthScale, 10 * depthScale, 22 * depthScale)
    ctx.beginPath()
    ctx.arc(0, -36 * depthScale, 7 * depthScale, 0, Math.PI * 2)
    ctx.fillStyle = '#FFC837'
    ctx.fill()
    ctx.strokeStyle = '#6B4A2B'
    ctx.stroke()
  } else {
    // Granary: a rounded silo with a cap.
    ctx.fillStyle = '#D9C08F'
    ctx.fillRect(-16 * depthScale, -30 * depthScale, 32 * depthScale, 34 * depthScale)
    ctx.strokeStyle = '#6B4A2B'
    ctx.lineWidth = 2
    ctx.strokeRect(-16 * depthScale, -30 * depthScale, 32 * depthScale, 34 * depthScale)
    ctx.beginPath()
    ctx.ellipse(0, -30 * depthScale, 16 * depthScale, 7 * depthScale, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#B5654A'
    ctx.fill()
  }

  ctx.restore()
}
