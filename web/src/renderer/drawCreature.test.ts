import { describe, it, expect, vi } from 'vitest'
import { getShadowAlphaStyle, getAuraGradient } from './drawCreature'

describe('getShadowAlphaStyle', () => {
  it('returns null once the shadow is too faint', () => {
    expect(getShadowAlphaStyle(80)).toBeNull()
    expect(getShadowAlphaStyle(1000)).toBeNull()
  })

  it('returns a full-strength style on the ground', () => {
    expect(getShadowAlphaStyle(0)).toBe('rgba(40, 32, 20, 0.28)')
  })

  it('fades as elevation rises', () => {
    const ground = getShadowAlphaStyle(0)!
    const high = getShadowAlphaStyle(50)!
    expect(ground).not.toBe(high)
  })

  it('reuses precomputed strings instead of building one per call', () => {
    // Both elevations round to the same bucket: identical string instance.
    expect(getShadowAlphaStyle(0)).toBe(getShadowAlphaStyle(1))
  })
})

describe('getAuraGradient', () => {
  function fakeCtx() {
    const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }));
    return { ctx: { createRadialGradient } as unknown as CanvasRenderingContext2D, createRadialGradient };
  }

  it('caches by quantised geometry', () => {
    const { ctx, createRadialGradient } = fakeCtx()
    const a = getAuraGradient(ctx, 100, 120, 'CARNIVORE')
    const b = getAuraGradient(ctx, 101, 121, 'CARNIVORE') // same buckets
    expect(b).toBe(a)
    expect(createRadialGradient).toHaveBeenCalledTimes(1)
  })

  it('keeps diets apart', () => {
    const { ctx, createRadialGradient } = fakeCtx()
    getAuraGradient(ctx, 100, 120, 'CARNIVORE')
    getAuraGradient(ctx, 100, 120, 'HERBIVORE')
    expect(createRadialGradient).toHaveBeenCalledTimes(2)
  })

  it('drops the cache when the canvas context changes', () => {
    const first = fakeCtx()
    getAuraGradient(first.ctx, 100, 120, 'CARNIVORE')

    const second = fakeCtx()
    getAuraGradient(second.ctx, 100, 120, 'CARNIVORE')

    // A gradient made by another canvas must not be reused.
    expect(second.createRadialGradient).toHaveBeenCalledTimes(1)
  })
})
