import { describe, it, expect } from 'vitest'
import { buildLineageTree } from './lineageTree'
import type { LineageNode } from '../types'

const node = (id: string, parentId: string | null, generation = 1): LineageNode => ({
  id, parentId, name: id, generation, diet: 'HERBIVORE',
  movement: 'CRAWLER', size: 'MEDIUM', hueShift: 0, bornAt: 0,
})

describe('buildLineageTree', () => {
  const lineage = [
    node('grandma', null, 1),
    node('mom', 'grandma', 2),
    node('focus', 'mom', 3),
    node('kid-a', 'focus', 4),
    node('kid-b', 'focus', 4),
    node('grandkid', 'kid-a', 5),
  ]
  const alive = new Set(['focus', 'kid-a', 'grandkid'])

  it('lists ancestors oldest first with negative depths', () => {
    const tree = buildLineageTree(lineage, alive, 'focus')

    expect(tree.ancestors.map((row) => row.node.id)).toEqual(['grandma', 'mom'])
    expect(tree.ancestors.map((row) => row.depth)).toEqual([-2, -1])
  })

  it('walks descendants breadth-first with positive depths', () => {
    const tree = buildLineageTree(lineage, alive, 'focus')

    expect(tree.descendants.map((row) => row.node.id)).toEqual(['kid-a', 'kid-b', 'grandkid'])
    expect(tree.descendants.map((row) => row.depth)).toEqual([1, 1, 2])
  })

  it('marks living and dead family members', () => {
    const tree = buildLineageTree(lineage, alive, 'focus')

    expect(tree.focus?.isAlive).toBe(true)
    expect(tree.ancestors[0].isAlive).toBe(false)
    expect(tree.descendants.find((row) => row.node.id === 'kid-b')?.isAlive).toBe(false)
  })

  it('bounds the depth below the focus', () => {
    const tree = buildLineageTree(lineage, alive, 'focus', 1)

    expect(tree.descendants.map((row) => row.node.id)).toEqual(['kid-a', 'kid-b'])
  })

  it('survives a parent cycle in a corrupt save', () => {
    const corrupt = [node('a', 'b'), node('b', 'a')]

    const tree = buildLineageTree(corrupt, new Set(), 'a')

    expect(tree.ancestors.map((row) => row.node.id)).toEqual(['b'])
  })

  it('handles a missing registry or focus', () => {
    expect(buildLineageTree(undefined, new Set(), 'ghost')).toEqual({ focus: null, ancestors: [], descendants: [] })
  })
})
