import type { WorldState } from '../types'

/**
 * claims.ts - the territory a settlement projects.
 *
 * Derived from finished nests on read: nothing is stored, so a claim can never
 * disagree with the map. Overlapping claims of different clans are contested
 * ground, surfaced in the HUD instead of silently overlapping.
 */
export const CLAIM_RADIUS = 380

export interface Claim {
  clanId: string
  x: number
  y: number
  radius: number
}

export function settlementClaims(world: WorldState): Claim[] {
  return (world.structures ?? [])
    .filter((structure) => structure.type === 'NEST' && structure.progress >= 1)
    .map((structure) => ({
      clanId: structure.clanId,
      x: structure.x,
      y: structure.y,
      radius: CLAIM_RADIUS,
    }))
}

export function claimsOverlap(a: Claim, b: Claim): boolean {
  if (a.clanId === b.clanId) return false
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy < (a.radius + b.radius) ** 2
}

/** Clans whose claim touches another clan's, for a "contested" badge. */
export function contestedClanIds(world: WorldState): Set<string> {
  const claims = settlementClaims(world)
  const contested = new Set<string>()
  for (let i = 0; i < claims.length; i++) {
    for (let j = i + 1; j < claims.length; j++) {
      if (!claimsOverlap(claims[i], claims[j])) continue
      contested.add(claims[i].clanId)
      contested.add(claims[j].clanId)
    }
  }
  return contested
}
