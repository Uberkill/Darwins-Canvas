import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CARD_HEIGHT, CARD_WIDTH, drawCreatureCard, getCreatureCardLines } from './creatureCard'
import type { CreatureCardData } from './creatureCard'
import { stubCanvasContext } from '../test/fakeCanvas'

const data: CreatureCardData = {
  name: 'Fang', diet: 'CARNIVORE', movement: 'PACER', size: 'LARGE',
  kills: 9, foodEaten: 2, age: 210.4, insight: 'Apex Predator', epitaph: 'A terror.',
}

const image = { width: 200, height: 200 } as HTMLImageElement

describe('creatureCard', () => {
  it('builds the card lines', () => {
    expect(getCreatureCardLines(data)).toEqual({
      traits: 'LARGE PACER CARNIVORE',
      stats: 'Kills 9  -  Food 2  -  Age 210s',
      footer: "Darwin's Canvas - a living ecosystem",
    })
  })
})

describe('drawCreatureCard', () => {
  beforeEach(() => {
    stubCanvasContext()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('draws the portrait, traits, insight and epitaph', () => {
    const out = drawCreatureCard(image, data)

    expect(out.width).toBe(CARD_WIDTH)
    expect(out.height).toBe(CARD_HEIGHT)
    const ctx = out.getContext('2d') as any
    expect(ctx.drawImage).toHaveBeenCalledWith(image, 200, 260, 200, 200)
    expect(ctx.fillText).toHaveBeenCalledWith('DARWINPEDIA', 40, 34)
    expect(ctx.fillText).toHaveBeenCalledWith('Fang', 40, 66)
    expect(ctx.fillText).toHaveBeenCalledWith('LARGE PACER CARNIVORE', 300, 575)
    expect(ctx.fillText).toHaveBeenCalledWith('Kills 9  -  Food 2  -  Age 210s', 300, 620)
    expect(ctx.fillText).toHaveBeenCalledWith('Apex Predator', 300, 660)
  })

  it('truncates a long name and epitaph', () => {
    const out = drawCreatureCard(image, {
      ...data,
      name: 'A Very Long Creature Name Indeed',
      epitaph: 'x'.repeat(80),
    })

    const ctx = out.getContext('2d') as any
    expect(ctx.fillText).toHaveBeenCalledWith('A Very Long Creat…', 40, 66)
  })

  it('returns the blank canvas when no context is available', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as never)

    const out = drawCreatureCard(image, data)

    expect(out.width).toBe(CARD_WIDTH)
    expect(out.height).toBe(CARD_HEIGHT)
  })
})
