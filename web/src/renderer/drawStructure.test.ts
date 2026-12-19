import { describe, expect, it, vi } from 'vitest'
import { drawStructure } from './drawStructure'
import { createFakeContext } from '../test/fakeCanvas'
import { CAMERA_TILT } from '../constants'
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

  it('draws every finished structure type', () => {
    for (const type of ['FARM', 'MINE', 'HUT', 'GRANARY', 'WALL', 'SHRINE'] as const) {
      const ctx = createFakeContext()
      drawStructure(ctx, nest({ type }), 900)
      expect(ctx.restore).toHaveBeenCalled()
    }

    const farm = createFakeContext()
    drawStructure(farm, nest({ type: 'FARM' }), 900)
    expect(farm.fillRect).toHaveBeenCalled()

    const wall = createFakeContext()
    drawStructure(wall, nest({ type: 'WALL' }), 900)
    expect(wall.fillRect).toHaveBeenCalled()

    const shrine = createFakeContext()
    drawStructure(shrine, nest({ type: 'SHRINE' }), 900)
    expect(shrine.fill).toHaveBeenCalled()
  })

  it('keeps upright buildings at full height instead of the ground squash', () => {
    const ctx = createFakeContext()

    drawStructure(ctx, nest({ type: 'HUT' }), 900)

    expect(ctx.scale).toHaveBeenCalledWith(1, CAMERA_TILT)
    expect(ctx.scale).toHaveBeenCalledWith(1, 1 / CAMERA_TILT)
  })

  it('keeps the nest and farm flat on the ground', () => {
    const nestCtx = createFakeContext()
    drawStructure(nestCtx, nest({ type: 'NEST' }), 900)
    expect(nestCtx.scale).not.toHaveBeenCalledWith(1, 1 / CAMERA_TILT)

    const farmCtx = createFakeContext()
    drawStructure(farmCtx, nest({ type: 'FARM' }), 900)
    expect(farmCtx.scale).not.toHaveBeenCalledWith(1, 1 / CAMERA_TILT)
  })

  it('draws a construction site with a progress bar', () => {
    const ctx = createFakeContext()

    drawStructure(ctx, nest({ progress: 0.5, wood: 2 }), 900)

    expect(ctx.ellipse).toHaveBeenCalledTimes(1)
    expect(ctx.fillRect).toHaveBeenCalledTimes(2) // track + fill
    expect(ctx.stroke).toHaveBeenCalledTimes(1)
  })

  it('marks a nest with its clan colour', () => {
    const ctx = createFakeContext()

    drawStructure(ctx, nest(), 900, '#FF6B9E')

    expect(ctx.strokeStyle).toBe('#FF6B9E')
  })

  it('flies a clan pennant on upright buildings', () => {
    const plain = createFakeContext()
    drawStructure(plain, nest({ type: 'HUT' }), 900)
    const marked = createFakeContext()
    drawStructure(marked, nest({ type: 'HUT' }), 900, '#00D8A1')

    // Flag: one stroke for the pole, one for the flag edge.
    expect(vi.mocked(marked.stroke).mock.calls.length).toBe(vi.mocked(plain.stroke).mock.calls.length + 2)
    expect(marked.fillStyle).toBe('#00D8A1')
  })
})
