import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { GameRenderer } from './Renderer'
import { stubCanvasContext, createFakeContext } from '../test/fakeCanvas'
import { createMockWorld, createMockCreature, createMockPlant } from '../test/factories'

describe('GameRenderer', () => {
  let ctx: CanvasRenderingContext2D
  let canvas: HTMLCanvasElement

  beforeEach(() => {
    ctx = createFakeContext()
    stubCanvasContext(ctx)
    canvas = document.createElement('canvas')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sizes the backing store for the logical viewport and DPR', () => {
    const renderer = new GameRenderer(canvas)
    renderer.resize(800, 600)

    expect(canvas.width).toBe(800 * (window.devicePixelRatio > 2 ? 2 : window.devicePixelRatio || 1))
    expect(canvas.style.width).toBe('800px')
  })

  it('draws a world without throwing', () => {
    const renderer = new GameRenderer(canvas)
    renderer.resize(800, 600)
    const world = createMockWorld({
      creatures: [createMockCreature({ id: 'c1' })],
      plants: [createMockPlant({ id: 'p1' })],
    })

    expect(() => renderer.draw(world)).not.toThrow()

    // The world, the floor and the entities all paint through the 2D context.
    expect((ctx.drawImage as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBeGreaterThan(0)
    expect((ctx.fillRect as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBeGreaterThan(0)
  })

  it('draws again after a resize', () => {
    const renderer = new GameRenderer(canvas)
    renderer.resize(400, 300)
    const world = createMockWorld({ creatures: [createMockCreature()] })

    expect(() => {
      renderer.draw(world)
      renderer.resize(900, 500)
      renderer.draw(world)
    }).not.toThrow()
  })
})
