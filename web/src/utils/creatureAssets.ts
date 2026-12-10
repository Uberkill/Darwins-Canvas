import type { Creature } from '../types'

/**
 * Re-shares identical baked-sprite objects between creatures.
 *
 * JSON export/import breaks reference sharing: every descendant gets its own
 * copy of the same sprite set. IndexedDB's structured clone only deduplicates
 * shared references, so without this the next save stores one full sprite set
 * per creature. Returns how many creatures were re-linked.
 */
export function dedupeCreatureAssets(creatures: Creature[]): number {
  const byIdle = new Map<string, NonNullable<Creature['bakedSprites']>>()
  let relinked = 0

  for (const creature of creatures) {
    const sprites = creature.bakedSprites
    if (!sprites) continue

    const candidate = byIdle.get(sprites.IDLE)
    if (
      candidate &&
      candidate.SLEEPING === sprites.SLEEPING &&
      candidate.EATING === sprites.EATING &&
      candidate.FIGHTING === sprites.FIGHTING
    ) {
      creature.bakedSprites = candidate
      relinked++
    } else {
      byIdle.set(sprites.IDLE, sprites)
    }
  }

  return relinked
}
