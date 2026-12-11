import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { DustField } from './dust'
import { createFakeContext, stubCanvasContext } from '../test/fakeCanvas'
import { createMockWorld } from '../test/factories'

describe('DustField', () => {
  beforeEach(() => {
    stubCanvasContext()
    // Deterministic particles: every depth is 0.75, so only the background layer draws.
    vi.spyOn(Math, 'random').mockReturnValue(0.75)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('draws the background particle layer in screen space', () => {
    const field = new DustField(1)
    const ctx = createFakeContext()
    const world = createMockWorld({ timeOfDay: 0.1, totalTime: 10 })

    field.draw(ctx, 1, 0.016, true, 800, 600, world)

    expect(ctx.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0)
    expect(ctx.save).toHaveBeenCalled()
    expect(ctx.restore).toHaveBeenCalled()
    expect(ctx.drawImage).toHaveBeenCalledTimes(150)
    expect(ctx.globalAlpha).toBe(1)
  })

  it('skips particles from the other parallax layer', () => {
    const field = new DustField(1)
    const ctx = createFakeContext()
    const world = createMockWorld()

    field.draw(ctx, 1, 0.016, false, 800, 600, world)

    // Every particle has depth 0.75, so the foreground layer draws none.
    expect(ctx.drawImage).not.toHaveBeenCalled()
  })

  it('wraps particles around the edges', () => {
    const field = new DustField(1)
    const ctx = createFakeContext()
    const world = createMockWorld()

    // A huge dt pushes every particle past the right edge and wraps it to -50.
    field.draw(ctx, 1, 1000, true, 800, 600, world)

    const firstX = (ctx.drawImage as any).mock.calls[0][1]
    expect(firstX).toBeLessThan(0)
  })

  it('stops drawing after dispose', () => {
    const field = new DustField(1)
    field.dispose()
    const ctx = createFakeContext()

    field.draw(ctx, 1, 0.016, true, 800, 600, createMockWorld())

    expect(ctx.drawImage).not.toHaveBeenCalled()
  })

  it('tints the sprite for night and day differently', () => {
    const dayCtx = createFakeContext()
    stubCanvasContext(dayCtx)
    new DustField(1).draw(dayCtx, 1, 0.016, true, 800, 600, createMockWorld({ timeOfDay: 0.1 }))
    const dayFill = dayCtx.fillStyle

    const nightCtx = createFakeContext()
    stubCanvasContext(nightCtx)
    new DustField(1).draw(nightCtx, 1, 0.016, true, 800, 600, createMockWorld({ timeOfDay: 0.7 }))
    const nightFill = nightCtx.fillStyle

    expect(dayFill).not.toBe(nightFill)
  })

  it('tints the sprite through dusk and dawn', () => {
    const duskCtx = createFakeContext()
    stubCanvasContext(duskCtx)
    new DustField(1).draw(duskCtx, 1, 0.016, true, 800, 600, createMockWorld({ timeOfDay: 0.52 }))
    expect(duskCtx.fillStyle).toBe('rgba(240, 224, 195, 1.0)')

    const dawnCtx = createFakeContext()
    stubCanvasContext(dawnCtx)
    new DustField(1).draw(dawnCtx, 1, 0.016, true, 800, 600, createMockWorld({ timeOfDay: 0.92 }))
    expect(dawnCtx.fillStyle).toBe('rgba(195, 191, 240, 1.0)')
  })

  it('wraps particles that drift past the left edge', () => {
    const field = new DustField(1)
    const ctx = createFakeContext()

    // Negative dt is the only way a particle crosses the left edge.
    field.draw(ctx, 1, -1000, true, 800, 600, createMockWorld())

    const firstX = (ctx.drawImage as any).mock.calls[0][1]
    expect(firstX).toBeGreaterThan(0)
  })
})
