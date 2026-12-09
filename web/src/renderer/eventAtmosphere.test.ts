import { describe, it, expect } from 'vitest'
import { EventAtmosphere } from './eventAtmosphere'
import { getShakeOffset } from './math2_5d'
import type { WorldEventType, WorldState } from '../types'

function worldAt(totalTime: number, activeEvent?: { type: WorldEventType; endsAt: number }): WorldState {
  return { totalTime, scratchpad: { activeEvent } } as unknown as WorldState
}

function magnitude(out: { x: number; y: number }): number {
  return Math.hypot(out.x, out.y)
}

describe('getShakeOffset', () => {
  it('is zero without trauma', () => {
    const out = { x: 9, y: 9 }
    getShakeOffset(0, 10, out)
    expect(out).toEqual({ x: 0, y: 0 })
  })

  it('is deterministic and bounded by the max offset', () => {
    const a = { x: 0, y: 0 }
    const b = { x: 0, y: 0 }
    getShakeOffset(1, 3.25, a)
    getShakeOffset(1, 3.25, b)
    expect(a).toEqual(b)
    expect(Math.abs(a.x)).toBeLessThanOrEqual(8)
    expect(Math.abs(a.y)).toBeLessThanOrEqual(8)
  })

  it('falls off quadratically with trauma', () => {
    const strong = { x: 0, y: 0 }
    const weak = { x: 0, y: 0 }
    getShakeOffset(1, 1.5, strong)
    getShakeOffset(0.5, 1.5, weak)
    expect(magnitude(weak)).toBeLessThan(magnitude(strong))
    expect(magnitude(weak)).toBeCloseTo(magnitude(strong) * 0.25, 6)
  })
})

describe('EventAtmosphere', () => {
  it('does nothing without an active event', () => {
    const atmosphere = new EventAtmosphere()
    atmosphere.update(worldAt(1), 1 / 60)
    expect(atmosphere.shake).toEqual({ x: 0, y: 0 })
  })

  it('kicks the shake once when an event starts, then decays it', () => {
    const atmosphere = new EventAtmosphere()
    const event = { type: 'METEOR' as const, endsAt: 6 }

    atmosphere.update(worldAt(0.1, event), 1 / 60)
    const first = { x: atmosphere.shake.x, y: atmosphere.shake.y }
    expect(magnitude(first)).toBeGreaterThan(0)

    // The same event must not re-kick the trauma; it only decays.
    for (let t = 0.2; t < 2; t += 0.1) atmosphere.update(worldAt(t, event), 0.1)
    expect(magnitude(atmosphere.shake)).toBeLessThan(magnitude(first))

    // Long after the event: fully settled.
    for (let t = 2; t < 10; t += 0.5) atmosphere.update(worldAt(t), 0.5)
    expect(atmosphere.shake).toEqual({ x: 0, y: 0 })
  })
})
