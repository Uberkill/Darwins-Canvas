import { describe, it, expect } from 'vitest'
import { getViewRect, isInView, getSpawnOffsetY, getWobbleRotation, getSquashStretch, getBakeScale } from './math2_5d'

describe('view rect culling', () => {
  const camera = { x: 1000, y: 400, zoom: 1 }

  it('contains the camera center and nearby entities', () => {
    const view = getViewRect(camera, 800, 600, 100)
    expect(isInView(1000, 400, view)).toBe(true)
    expect(isInView(1000, 1000, view)).toBe(true)
  })

  it('rejects entities far outside the viewport', () => {
    const view = getViewRect(camera, 800, 600, 100)
    expect(isInView(-5000, 400, view)).toBe(false)
    expect(isInView(1000, -5000, view)).toBe(false)
  })

  it('shrinks the visible area when zoomed in', () => {
    const wide = getViewRect(camera, 800, 600, 0)
    const close = getViewRect({ ...camera, zoom: 2 }, 800, 600, 0)
    expect(close.maxX - close.minX).toBeLessThan(wide.maxX - wide.minX)
  })
})

describe('animation helpers', () => {
  it('covers every bounce phase of the spawn drop', () => {
    for (const age of [0.1, 0.2, 0.3, 0.38]) {
      expect(Number.isFinite(getSpawnOffsetY(age))).toBe(true)
    }
    // Settled after the drop.
    expect(getSpawnOffsetY(1)).toBe(0)
  })

  it('wobbles only while moving with a valid direction', () => {
    expect(getWobbleRotation('IDLE', 1)).toBe(0)
    expect(getWobbleRotation('MOVING', Number.NaN)).toBe(0)
    expect(getWobbleRotation('MOVING', -1)).toBeLessThan(0)
    expect(getWobbleRotation('MOVING', 1)).toBeGreaterThan(0)
  })

  it('squashes and stretches hoppers through the jump', () => {
    const out = { scaleX: 1, scaleY: 1 }
    expect(getSquashStretch('HOPPER', 'JUMPING', 0.1, out)).toEqual({ scaleX: 0.85, scaleY: 1.3 })
    expect(getSquashStretch('HOPPER', 'JUMPING', Math.PI, out)).toEqual({ scaleX: 1.2, scaleY: 0.75 })
    // Negative phases wrap into the same cycle (here: the descending half).
    expect(getSquashStretch('HOPPER', 'JUMPING', -0.1, out)).toEqual({ scaleX: 1.2, scaleY: 0.75 })
    // Non-hoppers reset the output.
    expect(getSquashStretch('CRAWLER', 'IDLE', 0, out)).toEqual({ scaleX: 1, scaleY: 1 })
  })

  it('returns the full bake scale for invalid input', () => {
    expect(getBakeScale(Number.NaN, 100, 100)).toBe(1)
    expect(getBakeScale(100, 100, 0)).toBe(1)
    expect(getBakeScale(50, 50, 100)).toBe(1)
    expect(getBakeScale(1000, 500, 100)).toBe(0.1)
  })
})
