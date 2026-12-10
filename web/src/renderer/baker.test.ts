import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { bakeCreatureSprites } from './baker'
import { stubImageLoader, stubCanvasContext } from '../test/fakeCanvas'

describe('bakeCreatureSprites', () => {
  beforeEach(() => {
    stubImageLoader(128, 128)
    stubCanvasContext()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('bakes the four animated state frames', async () => {
    const sprites = await bakeCreatureSprites('data:image/png;base64,body', [])

    expect(Object.keys(sprites)).toEqual(['IDLE', 'SLEEPING', 'EATING', 'FIGHTING'])
    expect(sprites.IDLE).toBe('data:image/png;base64,baked')
  })

  it('draws the body and every decal in every frame', async () => {
    const ctx = stubCanvasContext()
    const decal = { type: 'EYE' as const, style: 'CARNIVORE_EYE', x: 50, y: 50, scale: 20, rotation: 0 }

    await bakeCreatureSprites('data:image/png;base64,body', [decal])

    // 4 frames x (body + 1 decal)
    expect((ctx.drawImage as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(8)
  })

  it('caps the baked sprite edge at 320px', async () => {
    stubImageLoader(1024, 1024)
    const widths = new Set<number>()
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
      widths.add(this.width)
      return 'data:image/png;base64,baked'
    })

    await bakeCreatureSprites('data:image/png;base64,big', [])

    expect(widths).toEqual(new Set([320]))
  })
})
