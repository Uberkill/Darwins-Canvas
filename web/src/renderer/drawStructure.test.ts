import { describe, expect, it } from 'vitest'
import { drawStructure } from './drawStructure'
import { createFakeContext } from '../test/fakeCanvas'
import type { Structure } from '../types'

const nest = (over: Partial<Structure> = {}): Structure => ({
  id: 's1', type: 'NEST', x: 100, y: 200, clanId: 'clan-a',
  health: 120, maxHealth: 120, progress: 1, wood: 4,
  ...over,
})

describe('drawStructure', () => {
  it('draws a finished nest as two stacked rings', () => {
    const ctx = createFakeContext()

    drawStructure(ctx, nest(), 900)

    expect(ctx.translate).toHaveBeenCalledWith(100, 200 * 0.4)
    expect(ctx.ellipse).toHaveBeenCalledTimes(2)
    expect(ctx.fill).toHaveBeenCalledTimes(2)
    expect(ctx.stroke).toHaveBeenCalledTimes(1)
  })

  it('draws a farm, a hut and a granary', () => {
    const farm = createFakeContext()
    drawStructure(farm, nest({ type: 'FARM' }), 900)
    expect(farm.fillRect).toHaveBeenCalled()

    for (const type of ['MINE', 'HUT', 'GRANARY'] as const) {
      const ctx = createFakeContext()
      drawStructure(ctx, nest({ type }), 900)
      expect(ctx.fill).toHaveBeenCalled()
      expect(ctx.restore).toHaveBeenCalled()
    }
  })

  it('draws a construction site with a progress bar', () => {
    const ctx = createFakeContext()

    drawStructure(ctx, nest({ progress: 0.5, wood: 2 }), 900)

    expect(ctx.ellipse).toHaveBeenCalledTimes(1)
    expect(ctx.fillRect).toHaveBeenCalledTimes(2) // track + fill
    expect(ctx.stroke).toHaveBeenCalledTimes(1)
  })
})
