import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getShadowAlphaStyle, getAuraGradient, drawCreature, drawCreatureShadow, drawTrackingMarker, drawClanRing } from './drawCreature'
import { getImage } from './imageCache'
import { createFakeContext } from '../test/fakeCanvas'
import { createMockCreature } from '../test/factories'
import { CAMERA_TILT } from '../constants'

vi.mock('./imageCache', () => ({ getImage: vi.fn() }))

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

describe('drawCreature', () => {
  beforeEach(() => {
    vi.mocked(getImage).mockReset().mockReturnValue({ complete: true, naturalWidth: 10 } as HTMLImageElement)
  })

  it('draws the sprite bottom-anchored', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ id: 'c1' })

    drawCreature(ctx, creature, 900)

    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number))
    expect(ctx.restore).toHaveBeenCalled()
  })

  it('flips the sprite when moving left', () => {
    const ctx = createFakeContext()

    drawCreature(ctx, createMockCreature({ direction: { vx: -1, vy: 0 } }), 900)

    expect((ctx.scale as any).mock.calls.some((call: number[]) => call[0] < 0)).toBe(true)
  })

  it('picks the animated frame from the baked sprites', () => {
    const bakedSprites = { IDLE: 'idle', SLEEPING: 'sleep', EATING: 'eat', FIGHTING: 'fight' }
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ behavior: 'SLEEPING' }, 'SLEEPING'],
      [{ state: 'EATING' }, 'EATING'],
      [{ lungeTimer: 1 }, 'EATING'],
      [{ state: 'FIGHTING' }, 'FIGHTING'],
    ]

    for (const [over, frame] of cases) {
      const ctx = createFakeContext()
      const creature = createMockCreature({ id: `c-${frame}-${Math.random()}`, bakedSprites, ...over })

      drawCreature(ctx, creature, 900)

      expect(getImage).toHaveBeenLastCalledWith(expect.stringContaining(`_${frame}`), bakedSprites[frame as keyof typeof bakedSprites])
    }
  })

  it('reuses the frame key per creature', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ id: 'c-cache', bakedSprites: { IDLE: 'idle', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' } })

    drawCreature(ctx, creature, 900)
    drawCreature(ctx, creature, 900)

    const ids = vi.mocked(getImage).mock.calls.map((call) => call[0])
    expect(ids[0]).toBe(ids[1])
  })

  it('fades elderly creatures', () => {
    const ctx = createFakeContext()

    drawCreature(ctx, createMockCreature({ age: 90, maxAge: 100 }), 900)

    expect(ctx.globalAlpha).toBe(0.72)
  })

  it('shakes damaged creatures deterministically', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ hitTimer: 1, age: 2 })

    drawCreature(ctx, creature, 900)

    expect(ctx.translate).toHaveBeenCalledWith(Math.sin(200) * 1.5, Math.cos(260) * 1.5)
  })

  it('draws the boss aura for level 5+ creatures', () => {
    const ctx = createFakeContext()

    drawCreature(ctx, createMockCreature({ level: 5, age: 1 }), 900)

    expect(ctx.createRadialGradient).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
    expect(ctx.globalAlpha).toBe(1)
  })

  it('falls back to a coloured circle while the image is not ready', () => {
    vi.mocked(getImage).mockReturnValue({ complete: false } as HTMLImageElement)
    const ctx = createFakeContext()

    drawCreature(ctx, createMockCreature({ diet: 'HERBIVORE' }), 900)

    expect(ctx.fillStyle).toBe('#8ab868')
    expect(ctx.arc).toHaveBeenCalled()
  })

  it('falls back when the image cache throws', () => {
    vi.mocked(getImage).mockImplementation(() => { throw new Error('decode') })
    const ctx = createFakeContext()

    expect(() => drawCreature(ctx, createMockCreature({ diet: 'CARNIVORE' }), 900)).not.toThrow()
    expect(ctx.fillStyle).toBe('#e07070')
  })
})

describe('drawCreatureShadow', () => {
  it('draws a directional ground shadow', () => {
    const ctx = createFakeContext()

    drawCreatureShadow(ctx, createMockCreature({ z: 0, age: 1 }), 900)

    expect(ctx.ellipse).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
  })

  it('skips the shadow once the creature is too high', () => {
    const ctx = createFakeContext()

    drawCreatureShadow(ctx, createMockCreature({ z: 100 }), 900)

    expect(ctx.ellipse).not.toHaveBeenCalled()
  })

  it('covers every bounce phase of the spawn drop', () => {
    for (const age of [0.1, 0.2, 0.3, 0.38]) {
      const ctx = createFakeContext()
      expect(() => drawCreatureShadow(ctx, createMockCreature({ age }), 900)).not.toThrow()
    }
  })
})

describe('drawClanRing', () => {
  it('strokes a tilted ring in the clan colour at the feet', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ x: 100, y: 200, currentScale: 1 })

    drawClanRing(ctx, creature, '#FF6B9E', 900)

    expect(ctx.translate).toHaveBeenCalledWith(100, 200 * CAMERA_TILT)
    expect(ctx.scale).toHaveBeenCalledWith(1, CAMERA_TILT)
    expect(ctx.strokeStyle).toBe('#FF6B9E')
    expect(ctx.arc).toHaveBeenCalled()
    expect(ctx.stroke).toHaveBeenCalled()
    expect(ctx.restore).toHaveBeenCalled()
  })
})

describe('drawTrackingMarker', () => {
  it('draws a pulsing diamond above the creature', () => {
    const ctx = createFakeContext()

    drawTrackingMarker(ctx, createMockCreature({ x: 300, y: 400 }), 1234, 900)

    expect(ctx.translate).toHaveBeenCalled()
    expect(ctx.moveTo).toHaveBeenCalledWith(0, -10)
    expect(ctx.lineTo).toHaveBeenCalledTimes(3)
    expect(ctx.closePath).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
    expect(ctx.stroke).toHaveBeenCalled()
    expect(ctx.restore).toHaveBeenCalled()
  })
})
