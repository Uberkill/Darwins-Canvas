import type { Creature, LineageNode, WorldState } from '../types'

/**
 * lineage.ts - bounded ancestry registry.
 *
 * Only living-and-recent creatures are registered. The registry is a flat
 * array capped at LINEAGE_CAP so it round-trips through JSON saves and never
 * grows for the lifetime of a world. Old nodes are evicted oldest-first; an
 * evicted ancestor simply ends an ancestry chain early.
 */
export const LINEAGE_CAP = 500

export function registerLineage(world: WorldState, creature: Creature): void {
  if (!world.lineage) world.lineage = []
  if (world.lineage.some((node) => node.id === creature.id)) return

  world.lineage.push({
    id: creature.id,
    parentId: creature.parentId ?? null,
    name: creature.name ?? 'Unknown',
    generation: creature.generation ?? 1,
    diet: creature.diet ?? 'HERBIVORE',
    movement: creature.movement ?? 'CRAWLER',
    size: creature.size ?? 'MEDIUM',
    hueShift: creature.hueShift ?? 0,
    bornAt: world.totalTime ?? 0,
  })

  if (world.lineage.length > LINEAGE_CAP) {
    world.lineage.splice(0, world.lineage.length - LINEAGE_CAP)
  }
}

export function markLineageDeath(world: WorldState, id: string): void {
  if (!world.lineage) return
  const node = world.lineage.find((entry) => entry.id === id)
  if (node && node.diedAt === undefined) node.diedAt = world.totalTime ?? 0
}

/**
 * The house a creature belongs to: named after its earliest recorded ancestor.
 * Derived from the registry on read - never stored, so old saves get dynasties
 * for free and an evicted founder simply starts a new house.
 */
export function getDynasty(lineage: LineageNode[] | undefined, id: string): string | undefined {
  const byId = new Map((lineage ?? []).map((node) => [node.id, node]))
  const seen = new Set<string>()
  let root: LineageNode | undefined
  let cursor: string | null | undefined = id

  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    const node = byId.get(cursor)
    if (!node) break
    root = node
    cursor = node.parentId
  }

  return root ? `House ${root.name}` : undefined
}

/** Renames the live creature and its registry node; blank names are ignored. */
export function renameCreature(world: WorldState, id: string, name: string): boolean {
  const trimmed = name.trim()
  if (!trimmed) return false
  const creature = world.creatures.find((entry) => entry.id === id)
  const node = world.lineage?.find((entry) => entry.id === id)
  if (!creature && !node) return false
  if (creature) creature.name = trimmed
  if (node) node.name = trimmed
  return true
}

/**
 * Walks parents up from `id`. Returns closest ancestor first. A visited set
 * guards against corrupt saves that contain a parent cycle.
 */
export function getAncestry(
  lineage: LineageNode[] | undefined,
  id: string,
  maxDepth = 10,
): LineageNode[] {
  const byId = new Map((lineage ?? []).map((node) => [node.id, node]))
  const chain: LineageNode[] = []
  const seen = new Set<string>([id])
  let cursor = byId.get(id)?.parentId ?? null

  while (cursor && chain.length < maxDepth && !seen.has(cursor)) {
    seen.add(cursor)
    const node = byId.get(cursor)
    if (!node) break
    chain.push(node)
    cursor = node.parentId
  }

  return chain
}

/** Living creatures that descend from `id`, however deep the tree goes. */
export function getLivingDescendants(
  lineage: LineageNode[] | undefined,
  creatures: Creature[],
  id: string,
): Creature[] {
  const childrenByParent = new Map<string, string[]>()
  for (const node of lineage ?? []) {
    if (!node.parentId) continue
    const siblings = childrenByParent.get(node.parentId)
    if (siblings) siblings.push(node.id)
    else childrenByParent.set(node.parentId, [node.id])
  }

  const descendants = new Set<string>()
  const queue: string[] = [id]
  while (queue.length > 0) {
    const current = queue.pop() as string
    for (const childId of childrenByParent.get(current) ?? []) {
      if (descendants.has(childId)) continue
      descendants.add(childId)
      queue.push(childId)
    }
  }

  return creatures.filter((creature) => descendants.has(creature.id))
}

/**
 * True when two creatures share an ancestor within `depth` steps (self
 * included). Used to keep close kin from mating. An empty registry (old save)
 * simply allows the pairing.
 */
export function sharesRecentAncestor(
  lineage: LineageNode[] | undefined,
  aId: string,
  bId: string,
  depth = 2,
): boolean {
  const ancestorsOf = (id: string): Set<string> => {
    const ids = new Set<string>([id])
    let cursor: string | null = id
    for (let i = 0; i < depth && cursor; i++) {
      const node: LineageNode | undefined = (lineage ?? []).find((entry) => entry.id === cursor)
      cursor = node?.parentId ?? null
      if (cursor) ids.add(cursor)
    }
    return ids
  }

  const a = ancestorsOf(aId)
  const b = ancestorsOf(bId)
  for (const id of a) {
    if (b.has(id)) return true
  }
  return false
}
