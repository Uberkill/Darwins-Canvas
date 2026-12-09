import { describe, it, expect } from 'vitest'
import { pickCreatureAt, isCreatureAt, creatureHitBox } from './hitTest'
import { createMockWorld, createMockCreature } from '../test/factories'

describe('hitTest', () => {
  it('hits a creature at its own feet position', () => {
    const c = createMockCreature({ x: 500, y: 500 })
    expect(isCreatureAt(c, 500, 500, 1, 1000)).toBe(true)
    expect(isCreatureAt(c, 500, 900, 1, 1000)).toBe(false)
    expect(isCreatureAt(c, -2000, 500, 1, 1000)).toBe(false)
  })

  it('picks the frontmost creature, not the first array hit', () => {
    // Array order deliberately disagrees with depth: the old tap path picked
    // the last array entry, while hover used the highest y.
    const front = createMockCreature({ id: 'front', x: 500, y: 450 })
    const back = createMockCreature({ id: 'back', x: 500, y: 400 })
    const world = createMockWorld({ creatures: [front, back], worldWidth: 2000, worldHeight: 1000 })

    expect(pickCreatureAt(world, 500, 450)?.id).toBe('front')
  })

  it('scales the hit box with depth like the renderer', () => {
    const far = createMockCreature({ y: 0 })
    const near = createMockCreature({ y: 1000 })
    expect(creatureHitBox(near, 1, 1000).scaledSize).toBeGreaterThan(
      creatureHitBox(far, 1, 1000).scaledSize,
    )
  })

  it('returns null when nothing is under the point', () => {
    const world = createMockWorld({ creatures: [createMockCreature({ x: 100, y: 100 })] })
    expect(pickCreatureAt(world, 1500, 800)).toBeNull()
  })
})
