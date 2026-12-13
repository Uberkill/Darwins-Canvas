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
  it('draws a swinging tool and dust at the creature feet', () => {
    const ctx = createFakeContext()
    const creature = createMockCreature({ x: 100, y: 200 })

    drawWorkIndicator(ctx, creature, order(), 1, 900)

    expect(ctx.translate).toHaveBeenCalledWith(100, 200 * 0.4)
    expect(ctx.stroke).toHaveBeenCalledTimes(1)
    expect(ctx.arc).toHaveBeenCalledTimes(4) // tool head + three dust puffs
    expect(ctx.restore).toHaveBeenCalled()
  })

  it('colours the head by what is being worked', () => {
    const headColor = (over: Partial<WorkOrder>): string => {
      const ctx = createFakeContext()
      const colors: string[] = []
      ;(ctx.arc as ReturnType<typeof vi.fn>).mockImplementation(() => colors.push(ctx.fillStyle as string))
      drawWorkIndicator(ctx, createMockCreature(), order(over), 0, 900)
      return colors[0] // the tool head is drawn before the dust
    }

    expect(headColor({ resource: 'STONE' })).toBe('#8A8D90')
    expect(headColor({ phase: 'BUILD' })).toBe('#FFC837')
    expect(headColor({})).toBe('#5FA84E')
  })
})
