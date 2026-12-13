import type { WorldState } from '../types'
import { CAMERA_TILT } from '../constants'
import { canAfford, spendDevotion } from './devotion'
import { pushJournal } from './journal'
import { strikeMeteorAt } from './systems/EventSystem'

/**
 * divineActs.ts - one-shot miracles paid from the devotion pool.
 *
 * Unlike the permanent Powers tree, these are deliberate acts: bring rain over
 * the deterministic weather cycle, or call a meteor down on the camera's
 * centre. Both spend the same pool the powers do, so a god chooses between
 * lasting strength and acting now. No state is persisted beyond the rain clock
 * (transient scratchpad) and the world itself.
 */
export const RAIN_COST = 8
export const RAIN_DURATION = 30
export const METEOR_COST = 15

export function canBringRain(world: WorldState): boolean {
  // Already raining (naturally or by an earlier act): do not waste faith.
  if (world.weather === 'RAIN') return false
  return canAfford(world, 'faith', RAIN_COST)
}

export function bringRain(world: WorldState): boolean {
  if (!canBringRain(world)) return false
  if (!spendDevotion(world, 'faith', RAIN_COST)) return false
  world.scratchpad.rainUntil = world.totalTime + RAIN_DURATION
  world.weather = 'RAIN'
  pushJournal(world, { type: 'PLAYER_TOOL', textKey: 'divineRain' })
  return true
}

/** The world point under the middle of the camera (camera.y is visual space). */
export function cameraCenterWorldPoint(world: WorldState): { x: number; y: number } {
  return { x: world.camera.x, y: world.camera.y / CAMERA_TILT }
}

export function canStrikeMeteor(world: WorldState): boolean {
  return canAfford(world, 'fear', METEOR_COST)
}

export function strikeMeteor(world: WorldState): boolean {
  if (!canStrikeMeteor(world)) return false
  if (!spendDevotion(world, 'fear', METEOR_COST)) return false
  const point = cameraCenterWorldPoint(world)
  strikeMeteorAt(world, point.x, point.y)
  pushJournal(world, { type: 'PLAYER_TOOL', textKey: 'divineMeteor' })
  return true
}
