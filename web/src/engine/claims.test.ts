import { describe, expect, it } from 'vitest'
import { claimsOverlap, CLAIM_RADIUS, contestedClanIds, settlementClaims } from './claims'
import { createMockWorld } from '../test/factories'
import type { Structure } from '../types'

const nest = (id: string, clanId: string, x: number, over: Partial<Structure> = {}): Structure => ({
  id, type: 'NEST', x, y: 100, clanId, health: 120, maxHealth: 120, progress: 1, wood: 4, ...over,
})

describe('claims', () => {
  it('claims only from finished nests', () => {
    const world = createMockWorld()
    world.structures = [
      nest('a', 'clan-a', 100),
      nest('b', 'clan-b', 200, { progress: 0.5 }),
      nest('c', 'clan-b', 300, { type: 'FARM' }),
    ]

    const claims = settlementClaims(world)

    expect(claims).toEqual([{ clanId: 'clan-a', x: 100, y: 100, radius: CLAIM_RADIUS }])
  })

  it('marks overlapping claims of different clans as contested', () => {
    const world = createMockWorld()
    world.structures = [
      nest('a', 'clan-a', 100),
      nest('b', 'clan-b', 100 + CLAIM_RADIUS),
      nest('c', 'clan-c', 5000),
    ]

    expect([...contestedClanIds(world)].sort()).toEqual(['clan-a', 'clan-b'])
  })

  it('never contests a clan with itself', () => {
    const a = { clanId: 'clan-a', x: 0, y: 0, radius: CLAIM_RADIUS }
    expect(claimsOverlap(a, { ...a })).toBe(false)
  })
})
