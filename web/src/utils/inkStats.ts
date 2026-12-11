import type { InkAnalysis } from '../types'

/**
 * inkStats.ts - the shape of a drawing becomes its biology.
 *
 * A creature's stats used to come only from its size/diet/decals. Analysing
 * the ink the player actually painted adds the "fat blob is a tank, thin
 * squiggle is a speedster" layer on top.
 */

/** Measures ink volume, the bounding-box aspect ratio and the coverage. */
export function analyzeInk(data: Uint8ClampedArray, width: number, height: number): InkAnalysis {
  let inkVolume = 0
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) {
        inkVolume++
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  const total = width * height
  if (inkVolume === 0 || maxX < 0) {
    return { inkVolume: 0, inkRatio: 1, coverage: 0 }
  }

  const boxW = maxX - minX + 1
  const boxH = maxY - minY + 1
  return {
    inkVolume,
    inkRatio: boxH > 0 ? boxW / boxH : 1,
    coverage: inkVolume / total,
  }
}

export interface InkModifiers {
  health: number
  speed: number
  drain: number
}

/**
 * Turns the analysis into stat multipliers.
 *
 * - Mass (coverage): more ink = more health and metabolism, less speed.
 * - Aerodynamics (wide, flat drawings): a wide box is fast but fragile.
 */
export function inkModifiers(analysis: InkAnalysis): InkModifiers {
  // 25% of the canvas painted reads as "full mass".
  const mass = Math.max(0, Math.min(1, analysis.coverage * 4))
  // A box 4x wider than it is tall reads as "fully aerodynamic".
  const aero = Math.max(0, Math.min(1, (analysis.inkRatio - 1) / 3))

  return {
    health: (1 + mass * 3) * (1 - aero * 0.5),
    speed: (1 - mass * 0.5) * (1 + aero),
    drain: 1 + mass * 0.5,
  }
}
