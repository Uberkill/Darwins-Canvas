import { describe, expect, it } from 'vitest'
import { drawWarIndicator } from './drawWar'
import { createFakeContext } from '../test/fakeCanvas'
import { createMockCreature } from '../test/factories'
import { CAMERA_TILT } from '../constants'

describe('drawWarIndicator', () => {
  it('draws upright over the creature with the clan colour', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ x: 120, y: 300 })

    drawWarIndicator(ctx, creature, '#FF6B9E', 900)

    expect(ctx.translate).toHaveBeenCalledWith(120, 300 * CAMERA_TILT)
    expect(ctx.scale).toHaveBeenCalledWith(1, 1 / CAMERA_TILT)
    expect(ctx.stroke).toHaveBeenCalled()
    // The pennant is the only fill, in the clan colour.
    expect(ctx.fill).toHaveBeenCalledTimes(1)
    expect(ctx.fillStyle).toBe('#FF6B9E')
    expect(ctx.restore).toHaveBeenCalled()
  })
})
