import { describe, expect, it, vi } from 'vitest'
import { drawWorkIndicator } from './drawWork'
import { createFakeContext } from '../test/fakeCanvas'
import { createMockCreature } from '../test/factories'
import type { WorkOrder } from '../types'

const order = (over: Partial<WorkOrder> = {}): WorkOrder => ({
  structureId: 's1', phase: 'GATHER', resource: 'WOOD',
  gatherX: 0, gatherY: 0, timer: 0, carried: 0, fromStockpile: false,
  ...over,
})

describe('drawWorkIndicator', () => {
  it('draws a swinging pick and dust while gathering', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ x: 100, y: 200 })

    drawWorkIndicator(ctx, creature, order(), 1, 900)

    expect(ctx.translate).toHaveBeenCalledWith(100, 200 * 0.4)
    expect(ctx.stroke).toHaveBeenCalledTimes(1)
    expect(ctx.arc).toHaveBeenCalledTimes(4) // pick head + three dust puffs
    expect(ctx.restore).toHaveBeenCalled()
  })

  it('draws a carried bundle while hauling, without dust', () => {
    const ctx = createFakeContext()

    drawWorkIndicator(ctx, createMockCreature(), order({ phase: 'HAUL' }), 1, 900)

    expect(ctx.fillRect).toHaveBeenCalledTimes(1)
    expect(ctx.strokeRect).toHaveBeenCalledTimes(1)
    expect(ctx.arc).not.toHaveBeenCalled()
  })

  it('draws a hammer while building', () => {
    const ctx = createFakeContext()

    drawWorkIndicator(ctx, createMockCreature(), order({ phase: 'BUILD' }), 1, 900)

    expect(ctx.fillRect).toHaveBeenCalledTimes(1)
    expect(ctx.arc).toHaveBeenCalledTimes(3) // dust only
  })

  it('colours the pick head by the resource', () => {
    const headColor = (resource: WorkOrder['resource']): string => {
      const ctx = createFakeContext()
      const colors: string[] = []
      ;(ctx.arc as ReturnType<typeof vi.fn>).mockImplementation(() => colors.push(ctx.fillStyle as string))
      drawWorkIndicator(ctx, createMockCreature(), order({ resource }), 0, 900)
      return colors[0]
    }

    expect(headColor('STONE')).toBe('#8A8D90')
    expect(headColor('WOOD')).toBe('#5FA84E')
  })
})
