import { describe, it, expect } from 'vitest'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { WorldState } from '../types'
import {
  bringRain, canBringRain, canStrikeMeteor, cameraCenterWorldPoint, strikeMeteor,
  METEOR_COST, RAIN_COST, RAIN_DURATION,
} from './divineActs'
import { CAMERA_TILT } from '../constants'

function makeWorld(): WorldState {
  const world = createMockWorld()
  world.devotion = { faith: 100, fear: 100 }
  world.weather = 'CLEAR'
  world.totalTime = 10
  // Camera centre maps to the world point (500, 1000).
  world.camera = { x: 500, y: 400, zoom: 1 }
  return world
}

describe('divine acts', () => {
  it('brings rain for a while and spends faith', () => {
    const world = makeWorld()

    expect(bringRain(world)).toBe(true)

    expect(world.weather).toBe('RAIN')
    expect(world.scratchpad.rainUntil).toBe(10 + RAIN_DURATION)
    expect(world.devotion.faith).toBe(100 - RAIN_COST)
    expect(world.journal?.at(-1)?.textKey).toBe('divineRain')
  })

  it('will not bring rain twice, or without faith', () => {
    const world = makeWorld()
    bringRain(world)
    expect(canBringRain(world)).toBe(false)

    const poor = makeWorld()
    poor.devotion = { faith: RAIN_COST - 1, fear: 0 }
    expect(canBringRain(poor)).toBe(false)
    expect(bringRain(poor)).toBe(false)
  })

  it('maps the camera centre back to world space', () => {
    expect(cameraCenterWorldPoint(makeWorld())).toEqual({ x: 500, y: 400 / CAMERA_TILT })
  })

  it('strikes a meteor at the camera centre and spends fear', () => {
    const world = makeWorld()
    const point = cameraCenterWorldPoint(world)
    const victim = createMockCreature({
      id: 'victim', x: point.x, y: point.y, health: 500, maxHealth: 500,
      hitTimer: 0, panicTimer: 0,
    })
    world.creatures = [victim]

    expect(strikeMeteor(world)).toBe(true)

    expect(victim.health).toBe(500 - 150)
    expect(victim.panicTimer).toBeGreaterThanOrEqual(2)
    expect(world.visualEffects?.some((effect) => effect.type === 'LIGHTNING')).toBe(true)
    expect(world.devotion.fear).toBe(100 - METEOR_COST)
    expect(world.journal?.at(-1)?.textKey).toBe('divineMeteor')
  })

  it('needs fear to strike', () => {
    const world = makeWorld()
    world.devotion = { faith: 100, fear: METEOR_COST - 1 }

    expect(canStrikeMeteor(world)).toBe(false)
    expect(strikeMeteor(world)).toBe(false)
  })
})
