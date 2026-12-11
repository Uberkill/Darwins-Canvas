/** Shared helpers for the Evolution Lab. */

import type { Creature, WorldState } from '../types'
import { APEX_LEVEL } from '../constants'

export const EVOLUTION_CANVAS_SIZE = 1024

/** First living apex creature that has not been evolved yet, if any. */
export function findEvolutionCandidate(world: WorldState): Creature | null {
  return world.creatures.find(
    (c) => c.health > 0 && c.level >= APEX_LEVEL && !c.hasEvolved,
  ) ?? null
}

/** Counts painted pixels on the transparent drawing layer. */
export function countInk(ctx: CanvasRenderingContext2D, size: number): number {
  const data = ctx.getImageData(0, 0, size, size).data
  let ink = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) ink++
  return ink
}

/** Flattens the locked body and the player's upgrade strokes into one PNG. */
export function compositeEvolution(baseDataUrl: string, drawing: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const out = document.createElement('canvas')
      out.width = EVOLUTION_CANVAS_SIZE
      out.height = EVOLUTION_CANVAS_SIZE
      const ctx = out.getContext('2d')
      if (!ctx) {
        reject(new Error('No 2D context for the evolution composite'))
        return
      }
      ctx.drawImage(img, 0, 0, EVOLUTION_CANVAS_SIZE, EVOLUTION_CANVAS_SIZE)
      ctx.drawImage(drawing, 0, 0)
      resolve(out.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Could not decode the creature image'))
    img.src = baseDataUrl
  })
}
