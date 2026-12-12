import { describe, it, expect } from 'vitest'
import {
  registerLineage, markLineageDeath, getAncestry, getDynasty, getLivingDescendants,
  renameCreature, sharesRecentAncestor, LINEAGE_CAP,
} from './lineage'
import type { Creature, LineageNode, WorldState } from '../types'

const asWorld = (over: Partial<WorldState> = {}): WorldState => ({
  totalTime: 10,
  creatures: [],
  ...over,
} as WorldState)

const asCreature = (over: Partial<Creature>): Creature => ({
  id: 'a',
  name: 'A',
  generation: 1,
  diet: 'HERBIVORE',
  movement: 'CRAWLER',
  size: 'MEDIUM',
  hueShift: 0,
  ...over,
} as Creature)

const node = (id: string, parentId: string | null): LineageNode => ({
  id,
  parentId,
  name: id.toUpperCase(),
  generation: 1,
  diet: 'HERBIVORE',
  movement: 'CRAWLER',
  size: 'MEDIUM',
  hueShift: 0,
  bornAt: 0,
})

describe('lineage', () => {
  it('registers creatures once', () => {
    const world = asWorld()
    registerLineage(world, asCreature({ id: 'a' }))
    registerLineage(world, asCreature({ id: 'a' }))
    expect(world.lineage).toHaveLength(1)
    expect(world.lineage![0].name).toBe('A')
  })

  it('records parent ids', () => {
    const world = asWorld()
    registerLineage(world, asCreature({ id: 'parent' }))
    registerLineage(world, asCreature({ id: 'child', parentId: 'parent', generation: 2 }))
    expect(world.lineage![1].parentId).toBe('parent')
  })

  it('evicts the oldest nodes beyond the cap', () => {
    const world = asWorld()
    for (let i = 0; i < LINEAGE_CAP + 5; i++) registerLineage(world, asCreature({ id: `c${i}` }))
    expect(world.lineage).toHaveLength(LINEAGE_CAP)
    expect(world.lineage![0].id).toBe('c5')
  })

  it('names a dynasty after the earliest recorded ancestor', () => {
    const lineage = [node('founder', null), node('child', 'founder'), node('grandchild', 'child')]

    expect(getDynasty(lineage, 'grandchild')).toBe('House FOUNDER')
    expect(getDynasty(lineage, 'founder')).toBe('House FOUNDER')
    expect(getDynasty(lineage, 'missing')).toBeUndefined()
  })

  it('guards the dynasty walk against parent cycles', () => {
    expect(getDynasty([node('a', 'b'), node('b', 'a')], 'a')).toBe('House B')
  })

  it('renames a creature and its registry node', () => {
    const world = asWorld({
      creatures: [asCreature({ id: 'a', name: 'Old' })],
      lineage: [node('a', null)],
    })

    expect(renameCreature(world, 'a', '  New Name  ')).toBe(true)
    expect(world.creatures[0].name).toBe('New Name')
    expect(world.lineage![0].name).toBe('New Name')
  })

  it('ignores blank renames and unknown ids', () => {
    const world = asWorld({ creatures: [asCreature({ id: 'a', name: 'Old' })] })

    expect(renameCreature(world, 'a', '   ')).toBe(false)
    expect(world.creatures[0].name).toBe('Old')
    expect(renameCreature(world, 'gone', 'New')).toBe(false)
  })

  it('marks a death timestamp only once', () => {
    const world = asWorld({ totalTime: 42 })
    registerLineage(world, asCreature({ id: 'a' }))
    markLineageDeath(world, 'a')
    markLineageDeath(world, 'a')
    expect(world.lineage![0].diedAt).toBe(42)
  })

  it('walks ancestry closest-first', () => {
    const lineage = [node('gp', null), node('p', 'gp'), node('c', 'p')]
    expect(getAncestry(lineage, 'c').map((n) => n.id)).toEqual(['p', 'gp'])
    expect(getAncestry(lineage, 'unknown')).toEqual([])
    expect(getAncestry(lineage, 'c', 1).map((n) => n.id)).toEqual(['p'])
  })

  it('guards against parent cycles in corrupt data', () => {
    const lineage = [node('a', 'b'), node('b', 'a')]
    expect(getAncestry(lineage, 'a').map((n) => n.id)).toEqual(['b'])
  })

  it('finds living descendants at any depth', () => {
    const lineage = [node('root', null), node('child', 'root'), node('grandchild', 'child')]
    const creatures = [
      asCreature({ id: 'child' }),
      asCreature({ id: 'grandchild' }),
      asCreature({ id: 'stranger' }),
    ]
    expect(getLivingDescendants(lineage, creatures, 'root').map((c) => c.id))
      .toEqual(['child', 'grandchild'])
    expect(getLivingDescendants(lineage, creatures, 'stranger')).toEqual([])
  })

  it('detects recent shared ancestry for mate choice', () => {
    const lineage = [node('gp', null), node('p', 'gp'), node('child', 'p'), node('stranger', null)]

    expect(sharesRecentAncestor(lineage, 'p', 'child', 2)).toBe(true)   // parent/child
    expect(sharesRecentAncestor(lineage, 'gp', 'child', 2)).toBe(true)  // grandparent
    expect(sharesRecentAncestor(lineage, 'child', 'stranger', 2)).toBe(false)
    // An empty registry (old save) never blocks a pairing.
    expect(sharesRecentAncestor(undefined, 'a', 'b')).toBe(false)
  })
})
