import { describe, it, expect } from 'vitest'
import { drawSpeechBubbles } from './speechBubbles'
import { createFakeContext } from '../test/fakeCanvas'
import { createMockWorld, createMockCreature } from '../test/factories'

const camera = { x: 0, y: 0, zoom: 1 }

const speaking = (over: Record<string, unknown> = {}) =>
  createMockCreature({ x: 0, y: 200, intent: 'Hungry', speechUntil: 10, ...over })

describe('drawSpeechBubbles', () => {
  it('draws a bubble with the creature intent', () => {
    const ctx = createFakeContext()
    const world = createMockWorld({ totalTime: 5, creatures: [speaking()] })

    drawSpeechBubbles(ctx, 1, world, camera, 800, 600)

    expect(ctx.fillText).toHaveBeenCalledWith('Hungry', expect.any(Number), expect.any(Number))
    expect(ctx.rect).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
    expect(ctx.stroke).toHaveBeenCalled()
  })

  it('skips creatures whose speech expired or who have no intent', () => {
    const ctx = createFakeContext()
    const world = createMockWorld({
      totalTime: 20,
      creatures: [
        speaking({ speechUntil: 10 }),
        speaking({ id: 'b', intent: undefined }),
      ],
    })

    drawSpeechBubbles(ctx, 1, world, camera, 800, 600)

    expect(ctx.fillText).not.toHaveBeenCalled()
  })

  it('truncates long intents', () => {
    const ctx = createFakeContext()
    const long = 'This intent is definitely longer than twenty-eight characters'
    const world = createMockWorld({ totalTime: 1, creatures: [speaking({ intent: long })] })

    drawSpeechBubbles(ctx, 1, world, camera, 800, 600)

    expect(ctx.fillText).toHaveBeenCalledWith(long.slice(0, 27) + '…', expect.any(Number), expect.any(Number))
  })

  it('caps the number of bubbles at six', () => {
    const ctx = createFakeContext()
    const creatures = Array.from({ length: 8 }, (_, i) =>
      speaking({ id: `c${i}`, x: -300 + i * 60, y: 200 }),
    )
    const world = createMockWorld({ totalTime: 1, creatures })

    drawSpeechBubbles(ctx, 1, world, camera, 800, 600)

    expect(ctx.fillText).toHaveBeenCalledTimes(6)
  })

  it('skips bubbles that would land off-screen', () => {
    const ctx = createFakeContext()
    const world = createMockWorld({ totalTime: 1, creatures: [speaking({ x: 100000 })] })

    drawSpeechBubbles(ctx, 1, world, camera, 800, 600)

    expect(ctx.fillText).not.toHaveBeenCalled()
  })

  it('sets the logical-space transform before drawing', () => {
    const ctx = createFakeContext()
    const world = createMockWorld({ totalTime: 1, creatures: [] })

    drawSpeechBubbles(ctx, 2, world, camera, 800, 600)

    expect(ctx.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0)
    expect(ctx.restore).toHaveBeenCalled()
  })
})
