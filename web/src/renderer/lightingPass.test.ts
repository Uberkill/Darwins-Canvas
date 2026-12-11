import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { LightingPass } from './lightingPass'
import { createFakeContext, stubCanvasContext } from '../test/fakeCanvas'
import { createMockWorld, createMockCreature } from '../test/factories'

describe('LightingPass', () => {
  let ctx: CanvasRenderingContext2D

  beforeEach(() => {
    ctx = createFakeContext()
    stubCanvasContext(ctx)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const camera = { x: 1000, y: 400, zoom: 1 }

  it('composites the darkness overlay onto the main canvas', () => {
    const lighting = new LightingPass()
    lighting.resize(800, 600, 1)
    const world = createMockWorld()

    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)

    expect(ctx.drawImage).toHaveBeenCalledTimes(1)
    expect(ctx.fillRect).toHaveBeenCalled()
  })

  it('punches light holes for visible carnivores and the lure', () => {
    const lighting = new LightingPass()
    lighting.resize(800, 600, 1)
    const world = createMockWorld({
      creatures: [createMockCreature({ id: 'c', diet: 'CARNIVORE', x: 1000, y: 1000 })],
    })
    world.activeLure = { x: 1000, y: 1000, timer: 2 }

    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)

    expect(ctx.createRadialGradient).toHaveBeenCalled()
  })

  it('skips glows for off-screen creatures', () => {
    const lighting = new LightingPass()
    lighting.resize(800, 600, 1)
    const world = createMockWorld({
      creatures: [createMockCreature({ id: 'far', diet: 'CARNIVORE', x: 1_000_000, y: 1_000_000 })],
    })

    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)

    expect(ctx.createRadialGradient).not.toHaveBeenCalled()
  })

  it('draws a bigger aura for boss creatures', () => {
    const lighting = new LightingPass()
    lighting.resize(800, 600, 1)
    const world = createMockWorld({
      creatures: [createMockCreature({ id: 'boss', diet: 'HERBIVORE', level: 5, x: 1000, y: 400 })],
    })

    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)

    expect(ctx.createRadialGradient).toHaveBeenCalled()
  })

  it('reuses cached gradients and drops them on resize', () => {
    const lighting = new LightingPass()
    lighting.resize(800, 600, 1)
    const world = createMockWorld({
      creatures: [createMockCreature({ id: 'c', diet: 'CARNIVORE', x: 1000, y: 400 })],
    })

    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)
    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)
    const calls = (ctx.createRadialGradient as any).mock.calls.length

    lighting.resize(800, 600, 1)
    lighting.draw(ctx, world, 0.5, 800, 600, camera, 1)

    expect((ctx.createRadialGradient as any).mock.calls.length).toBe(calls + 1)
  })
})
