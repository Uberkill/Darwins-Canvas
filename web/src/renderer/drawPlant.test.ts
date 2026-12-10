import { describe, it, expect } from 'vitest'
import { drawPlant } from './drawPlant'
import { createFakeContext } from '../test/fakeCanvas'
import { CAMERA_TILT } from '../constants'
import type { Plant } from '../types'

const plant = (over: Partial<Plant> = {}) => ({
  id: 'p',
  type: 'PLANT',
  x: 100,
  y: 200,
  growthStage: 0.5,
  wobblePhase: 0,
  ...over,
}) as Plant

describe('drawPlant', () => {
  it('draws a green plant body plus a highlight at the tilted position', () => {
    const ctx = createFakeContext()

    drawPlant(ctx, plant(), 900)

    expect(ctx.translate).toHaveBeenCalledWith(100, 200 * CAMERA_TILT)
    expect(ctx.arc).toHaveBeenCalledTimes(2)
    expect(ctx.fill).toHaveBeenCalledTimes(2)
    expect(ctx.stroke).toHaveBeenCalledTimes(1)
    expect(ctx.fillStyle).toBe('rgba(255, 255, 255, 0.4)') // last fill is the highlight
    expect(ctx.save).toHaveBeenCalled()
    expect(ctx.restore).toHaveBeenCalled()
  })

  it('draws meat in red', () => {
    const ctx = createFakeContext()

    drawPlant(ctx, plant({ type: 'MEAT' }), 900)

    // The body fill is set before the last highlight overwrite; capture via arcs.
    expect(ctx.arc).toHaveBeenCalledTimes(2)
    expect(ctx.strokeStyle).toBe('#9e1a24')
  })

  it('grows with the growth stage', () => {
    const small = createFakeContext()
    drawPlant(small, plant({ growthStage: 0 }), 900)
    const large = createFakeContext()
    drawPlant(large, plant({ growthStage: 1 }), 900)

    const radius = (ctx: CanvasRenderingContext2D) => (ctx.arc as any).mock.calls[0][2]
    expect(radius(large)).toBeGreaterThan(radius(small))
  })

  it('shrinks plants near the top of the world (depth)', () => {
    const near = createFakeContext()
    drawPlant(near, plant({ y: 0 }), 900)
    const far = createFakeContext()
    drawPlant(far, plant({ y: 900 }), 900)

    const scaleX = (ctx: CanvasRenderingContext2D) => (ctx.scale as any).mock.calls[0][0]
    expect(scaleX(near)).toBeLessThan(scaleX(far))
  })

  it('clamps depth for positions outside the world', () => {
    const ctx = createFakeContext()

    drawPlant(ctx, plant({ y: -500 }), 900)

    expect((ctx.scale as any).mock.calls[0][0]).toBeGreaterThan(0)
  })
})
