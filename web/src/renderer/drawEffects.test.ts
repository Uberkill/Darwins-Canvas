import { describe, it, expect } from 'vitest'
import { drawEffects } from './drawEffects'
import { createFakeContext } from '../test/fakeCanvas'
import type { VisualEffect } from '../types'

const effect = (over: Partial<VisualEffect>): VisualEffect => ({
  id: 'e',
  type: 'LIGHTNING',
  x: 100,
  y: 200,
  timer: 0.5,
  maxTimer: 1,
  seed: 42,
  ...over,
})

describe('drawEffects', () => {
  it('draws nothing for an empty list', () => {
    const ctx = createFakeContext()
    drawEffects(ctx, [])
    expect(ctx.save).not.toHaveBeenCalled()
  })

  it('draws every effect type without throwing', () => {
    const ctx = createFakeContext()
    const effects: VisualEffect[] = [
      effect({ id: 'l', type: 'LIGHTNING' }),
      effect({ id: 'h', type: 'HEAL' }),
      effect({ id: 's', type: 'SPAWN' }),
      effect({ id: 'x', type: 'HEART' }),
    ]

    expect(() => drawEffects(ctx, effects)).not.toThrow()

    expect(ctx.save).toHaveBeenCalledTimes(4)
    expect(ctx.restore).toHaveBeenCalledTimes(4)
    expect(ctx.stroke).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
    expect(ctx.bezierCurveTo).toHaveBeenCalled() // heart shape
    expect(ctx.createLinearGradient).toHaveBeenCalled() // spawn pillar
  })

  it('fades an effect out as its timer runs down', () => {
    const fresh = createFakeContext()
    drawEffects(fresh, [effect({ type: 'HEAL', timer: 1, maxTimer: 1 })])
    const faded = createFakeContext()
    drawEffects(faded, [effect({ type: 'HEAL', timer: 0.1, maxTimer: 1 })])

    expect(fresh.fillStyle).not.toBe(faded.fillStyle)
  })
})
