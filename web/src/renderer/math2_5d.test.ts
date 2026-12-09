import { describe, it, expect } from 'vitest'
import { getViewRect, isInView } from './math2_5d'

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
