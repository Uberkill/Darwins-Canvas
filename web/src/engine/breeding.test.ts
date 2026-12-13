import { describe, expect, it, vi } from 'vitest'

vi.mock('../renderer/imageCache', () => ({ generateTintedImage: vi.fn() }))

import { breedCreatures, canBreed, LAB_ADULT_AGE, previewOffspring } from './breeding'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { LineageNode } from '../types'

const adult = (over: Parameters<typeof createMockCreature>[0] = {}) =>
  createMockCreature({ age: LAB_ADULT_AGE, ...over })

const node = (id: string, parentId: string | null): LineageNode => ({
  id, parentId, name: id.toUpperCase(), generation: 1, diet: 'HERBIVORE',
  movement: 'CRAWLER', size: 'MEDIUM', hueShift: 0, bornAt: 0,
})

describe('breeding', () => {
  it('refuses the impossible pairs', () => {
    const world = createMockWorld()
    const a = adult({ id: 'a' })

    expect(canBreed(undefined, a, world.lineage)).toEqual({ ok: false, reason: 'Pick two parents.' })
    expect(canBreed(a, a, world.lineage).ok).toBe(false)
    expect(canBreed(a, adult({ id: 'b', age: 1 }), world.lineage).reason).toBe('Both parents must be adults.')
    expect(canBreed(a, adult({ id: 'b', diet: 'CARNIVORE' }), world.lineage).reason).toBe('Parents must share a diet.')
    expect(canBreed(a, adult({ id: 'b', health: 0 }), world.lineage).ok).toBe(false)
  })

  it('refuses close kin', () => {
    const lineage = [node('a', null), node('b', 'a')]

    expect(canBreed(adult({ id: 'a' }), adult({ id: 'b' }), lineage).reason).toBe('Close kin make poor mates.')
  })

  it('previews the blend of two parents', () => {
    const a = adult({
      id: 'a',
      baseStats: { speed: 100, sightRadius: 200, maxHealth: 100, renderScale: 1, damage: 10 },
      knowledge: ['FORAGING'],
    })
    const b = adult({
      id: 'b',
      baseStats: { speed: 140, sightRadius: 300, maxHealth: 80, renderScale: 1, damage: 20 },
      knowledge: ['KINSHIP'],
    })

    const preview = previewOffspring(a, b)

    expect(preview.stats).toEqual({ speed: 120, sightRadius: 250, maxHealth: 90, damage: 15 })
    expect(preview.generation).toBe(a.generation + 1)
    expect(preview.knowledge).toEqual(expect.arrayContaining(['FORAGING', 'KINSHIP']))
  })

  it('breeds a real baby into the world', () => {
    const world = createMockWorld()
    const a = adult({ id: 'a', hunger: 80, knowledge: ['FORAGING'] })
    const b = adult({ id: 'b', hunger: 80, knowledge: ['KINSHIP'] })
    world.creatures = [a, b]
    world.lineage = []

    const baby = breedCreatures(world, 'a', 'b')

    expect(baby).not.toBeNull()
    expect(world.creatures).toHaveLength(3)
    expect(baby!.generation).toBe(a.generation + 1)
    expect(baby!.knowledge).toEqual(expect.arrayContaining(['FORAGING', 'KINSHIP']))
    expect(a.hunger).toBe(60)
    expect(b.hunger).toBe(60)
  })

  it('refuses to breed an invalid pair', () => {
    const world = createMockWorld()
    world.creatures = [adult({ id: 'a' }), adult({ id: 'b', diet: 'CARNIVORE' })]

    expect(breedCreatures(world, 'a', 'b')).toBeNull()
    expect(world.creatures).toHaveLength(2)
  })
})
