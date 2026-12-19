import { describe, it, expect } from 'vitest'
import { pickCreatureAt, pickStructureAt, isCreatureAt, isStructureAt, creatureHitBox } from './hitTest'
import { createMockWorld, createMockCreature } from '../test/factories'
import type { Structure } from '../types'

const structure = (over: Partial<Structure> = {}): Structure => ({
  id: 's1', type: 'NEST', x: 400, y: 400, clanId: 'clan-a',
  health: 1, maxHealth: 1, progress: 1, wood: 0,
  ...over,
})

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

  it('picks a structure and treats its body above the ground as a hit', () => {
    const world = createMockWorld({ structures: [structure()] })

    expect(pickStructureAt(world, 400, 400)?.id).toBe('s1')
    // 20 world px above the feet is the building body, not empty ground.
    expect(isStructureAt(structure(), 400, 380, 1)).toBe(true)
    expect(pickStructureAt(world, 1500, 800)).toBeNull()
  })

  it('picks the frontmost structure when two overlap', () => {
    const back = structure({ id: 'back', y: 480 })
    const front = structure({ id: 'front', y: 500 })
    const world = createMockWorld({ structures: [back, front] })

    expect(pickStructureAt(world, 400, 500)?.id).toBe('front')
  })
})
