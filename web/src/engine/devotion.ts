import type { Devotion, WorldState } from '../types'

/**
 * devotion.ts - the player's two standing currencies.
 *
 * Faith is earned by kindness (heals, shrines); fear by destruction (smites).
 * Both are spent on god tools, so a kind god and a cruel god play differently.
 * The pool lives on the world and is persisted with it.
 */
export type DevotionResource = 'faith' | 'fear'

export const FAITH_PER_HEAL = 2
export const FEAR_PER_SMITE = 2

export function emptyDevotion(): Devotion {
  return { faith: 0, fear: 0 }
}

export function creditDevotion(world: WorldState, resource: DevotionResource, amount: number): number {
  const pool = world.devotion ?? (world.devotion = emptyDevotion())
  pool[resource] = Math.max(0, pool[resource] + amount)
  return pool[resource]
}

export function canAfford(world: WorldState, resource: DevotionResource, amount: number): boolean {
  return (world.devotion?.[resource] ?? 0) >= amount
}

export function spendDevotion(world: WorldState, resource: DevotionResource, amount: number): boolean {
  if (!canAfford(world, resource, amount)) return false
  world.devotion[resource] -= amount
  return true
}
