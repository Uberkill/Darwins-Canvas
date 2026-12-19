import type { Structure, StructureType } from '../types'
import { CAMERA_TILT } from '../constants'
import { getDepthScale } from './math2_5d'

/**
 * drawStructure - settlement buildings in the same 2.5D plane as creatures.
 *
 * The world is drawn on a tilted ground plane, so flat things (the nest's
 * rings, a farm plot) stay in ground space and get the perspective squash.
 * Anything that stands UP - huts, walls, the shrine - is drawn after undoing
 * that tilt, or a house would render at 40% of its height and look flattened.
 */

function drawHut(ctx: CanvasRenderingContext2D, d: number): void {
  ctx.fillStyle = '#E2C79A'
  ctx.fillRect(-20 * d, -26 * d, 40 * d, 26 * d)
  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.strokeRect(-20 * d, -26 * d, 40 * d, 26 * d)
  ctx.fillStyle = '#B5654A'
  ctx.beginPath()
  ctx.moveTo(-26 * d, -26 * d)
  ctx.lineTo(0, -44 * d)
  ctx.lineTo(26 * d, -26 * d)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#6B4A2B'
  ctx.fillRect(-5 * d, -14 * d, 10 * d, 14 * d)
}

function drawMine(ctx: CanvasRenderingContext2D, d: number): void {
  ctx.beginPath()
  ctx.ellipse(0, 0, 28 * d, 20 * d, 0, Math.PI, Math.PI * 2)
  ctx.fillStyle = '#8A8D90'
  ctx.fill()
  ctx.strokeStyle = '#4A4D50'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, 0, 9 * d, 8 * d, 0, Math.PI, Math.PI * 2)
  ctx.fillStyle = '#2B2620'
  ctx.fill()
}

function drawWall(ctx: CanvasRenderingContext2D, d: number): void {
  ctx.fillStyle = '#B9B2A6'
  ctx.fillRect(-30 * d, -24 * d, 60 * d, 24 * d)
  ctx.strokeStyle = '#6B6157'
  ctx.lineWidth = 2
  ctx.strokeRect(-30 * d, -24 * d, 60 * d, 24 * d)
  ctx.fillStyle = '#8F887D'
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const offset = row % 2 === 0 ? 0 : 10
      ctx.fillRect((-30 + col * 20 + offset) * d, (-21 + row * 8) * d, 16 * d, 5 * d)
    }
  }
  // Crenellations: a wall reads as a wall from above only with a broken top.
  ctx.fillStyle = '#B9B2A6'
  for (let i = 0; i < 4; i++) ctx.fillRect((-28 + i * 16) * d, -28 * d, 8 * d, 6 * d)
}

function drawShrine(ctx: CanvasRenderingContext2D, d: number): void {
  ctx.fillStyle = '#D9C08F'
  ctx.fillRect(-15 * d, -8 * d, 30 * d, 8 * d)
  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.strokeRect(-15 * d, -8 * d, 30 * d, 8 * d)
  ctx.fillStyle = '#E2C79A'
  ctx.fillRect(-5 * d, -34 * d, 10 * d, 26 * d)
  ctx.strokeRect(-5 * d, -34 * d, 10 * d, 26 * d)
  ctx.beginPath()
  ctx.arc(0, -42 * d, 8 * d, 0, Math.PI * 2)
  ctx.fillStyle = '#FFC837'
  ctx.fill()
  ctx.strokeStyle = '#6B4A2B'
  ctx.stroke()
}

function drawGranary(ctx: CanvasRenderingContext2D, d: number): void {
  ctx.fillStyle = '#D9C08F'
  ctx.fillRect(-16 * d, -36 * d, 32 * d, 36 * d)
  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.strokeRect(-16 * d, -36 * d, 32 * d, 36 * d)
  ctx.beginPath()
  ctx.ellipse(0, -36 * d, 16 * d, 7 * d, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#B5654A'
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#6B4A2B'
  ctx.fillRect(-4 * d, -16 * d, 8 * d, 16 * d)
}

const UPRIGHT_DRAWERS: Partial<Record<StructureType, (ctx: CanvasRenderingContext2D, d: number) => void>> = {
  HUT: drawHut,
  MINE: drawMine,
  WALL: drawWall,
  SHRINE: drawShrine,
  GRANARY: drawGranary,
}

export function drawStructure(
  ctx: CanvasRenderingContext2D,
  structure: Structure,
  worldHeight: number = 900,
  clanColor?: string,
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
    // The nest is the seat of the clan: its ring wears the clan colour.
    ctx.strokeStyle = clanColor ?? '#6B4A2B'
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
    ctx.strokeStyle = clanColor ?? '#5E462B'
    ctx.lineWidth = 2
    ctx.strokeRect(-28 * depthScale, -14 * depthScale, 56 * depthScale, 28 * depthScale)
    ctx.fillStyle = '#5FA84E'
    for (let row = -2; row <= 2; row++) {
      ctx.fillRect(-22 * depthScale, row * 6 * depthScale, 44 * depthScale, 2 * depthScale)
    }
  } else {
    const draw = UPRIGHT_DRAWERS[structure.type]
    if (draw) {
      // Undo the ground tilt so the building keeps its drawn height.
      ctx.scale(1, 1 / CAMERA_TILT)
      draw(ctx, depthScale)
      if (clanColor) drawClanPennant(ctx, depthScale, clanColor)
    }
  }

  ctx.restore()
}

/** A small clan-coloured flag, so a building reads as someone's. */
function drawClanPennant(ctx: CanvasRenderingContext2D, d: number, color: string): void {
  const poleX = 22 * d
  const poleTop = -48 * d
  ctx.strokeStyle = '#6B4A2B'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(poleX, -18 * d)
  ctx.lineTo(poleX, poleTop)
  ctx.stroke()

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(poleX, poleTop)
  ctx.lineTo(poleX + 16 * d, poleTop + 5 * d)
  ctx.lineTo(poleX, poleTop + 10 * d)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(74, 59, 50, 0.6)'
  ctx.lineWidth = 1
  ctx.stroke()
}
