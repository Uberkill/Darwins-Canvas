import { describe, it, expect } from 'vitest'
import { dedupeCreatureAssets } from './creatureAssets'
import { createMockCreature } from '../test/factories'

function sprites(tag: string) {
  return {
    IDLE: `idle-${tag}`, SLEEPING: `sleep-${tag}`,
    EATING: `eat-${tag}`, FIGHTING: `fight-${tag}`,
  }
}

describe('dedupeCreatureAssets', () => {
  it('re-shares identical sprite sets that a JSON round-trip split apart', () => {
    const a = createMockCreature({ id: 'a', bakedSprites: sprites('x') })
    const b = createMockCreature({ id: 'b', bakedSprites: sprites('x') })
    expect(a.bakedSprites).not.toBe(b.bakedSprites)

    const relinked = dedupeCreatureAssets([a, b])

    expect(relinked).toBe(1)
    expect(b.bakedSprites).toBe(a.bakedSprites)
  })

  it('keeps different sprite sets apart', () => {
    const a = createMockCreature({ id: 'a', bakedSprites: sprites('x') })
    const b = createMockCreature({ id: 'b', bakedSprites: sprites('y') })

    dedupeCreatureAssets([a, b])

    expect(b.bakedSprites).not.toBe(a.bakedSprites)
  })

  it('does not merge sets that share IDLE but differ in another frame', () => {
    const a = createMockCreature({ id: 'a', bakedSprites: sprites('x') })
    const b = createMockCreature({
      id: 'b',
      bakedSprites: { ...sprites('x'), FIGHTING: 'different' },
    })

    dedupeCreatureAssets([a, b])

    expect(b.bakedSprites).not.toBe(a.bakedSprites)
  })

  it('ignores creatures without baked sprites', () => {
    const a = createMockCreature({ id: 'a' })
    expect(dedupeCreatureAssets([a])).toBe(0)
  })
})
