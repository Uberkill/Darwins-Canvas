import type { LineageNode } from '../types'

/**
 * lineageTree.ts - turns the flat lineage registry into an inspectable family
 * tree around one creature.
 *
 * The registry is a flat, capped array (oldest evicted first), so this walks
 * parent links upward and children breadth-first downward, guarding against
 * cycles from corrupt saves.
 */

export interface LineageRow {
  node: LineageNode
  /** -N = N generations above the focus, +N = N below. */
  depth: number
  isAlive: boolean
}

export interface LineageTree {
  focus: LineageRow | null
  /** Oldest ancestor first. */
  ancestors: LineageRow[]
  /** Breadth-first descendants. */
  descendants: LineageRow[]
}

export function buildLineageTree(
  lineage: LineageNode[] | undefined,
  livingIds: ReadonlySet<string>,
  focusId: string,
  maxDown = 4,
): LineageTree {
  const byId = new Map((lineage ?? []).map((node) => [node.id, node]))
  const focusNode = byId.get(focusId)
  const focus: LineageRow | null = focusNode
    ? { node: focusNode, depth: 0, isAlive: livingIds.has(focusId) }
    : null

  // Ancestors: walk parent links up, then present oldest first.
  const ancestors: LineageRow[] = []
  const seen = new Set<string>([focusId])
  let cursor = focusNode?.parentId ?? null
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    const node = byId.get(cursor)
    if (!node) break
    ancestors.push({ node, depth: -ancestors.length - 1, isAlive: livingIds.has(node.id) })
    cursor = node.parentId
  }
  ancestors.reverse()

  // Descendants: breadth-first, bounded in depth.
  const childrenByParent = new Map<string, string[]>()
  for (const node of lineage ?? []) {
    if (!node.parentId) continue
    const siblings = childrenByParent.get(node.parentId)
    if (siblings) siblings.push(node.id)
    else childrenByParent.set(node.parentId, [node.id])
  }

  const descendants: LineageRow[] = []
  const visited = new Set<string>([focusId])
  const queue: Array<{ id: string; depth: number }> = [{ id: focusId, depth: 0 }]
  while (queue.length > 0) {
    const { id, depth } = queue.shift()!
    if (depth >= maxDown) continue
    for (const childId of childrenByParent.get(id) ?? []) {
      if (visited.has(childId)) continue
      visited.add(childId)
      const node = byId.get(childId)
      if (!node) continue
      descendants.push({ node, depth: depth + 1, isAlive: livingIds.has(node.id) })
      queue.push({ id: childId, depth: depth + 1 })
    }
  }

  return { focus, ancestors, descendants }
}
