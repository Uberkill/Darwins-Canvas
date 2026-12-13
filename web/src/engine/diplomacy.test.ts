import { describe, it, expect } from 'vitest'
import { createMockWorld } from '../test/factories'
import type { WorldState } from '../types'
import {
  brokerPeace, canBrokerPeace, canGift, canIncite, diplomacyPairs,
  giftClan, inciteClan, GIFT_AMOUNT, GIFT_COST, INCITE_AMOUNT, PAIR_CAP, PEACE_COST,
} from './diplomacy'
import { adjustRelation, ALLY_AT, getRelation, pairKey } from './relations'
import { PEACE_VALUE } from './war'
import { formatJournalEntry } from './journal'

function makeWorld(): WorldState {
  const world = createMockWorld()
  world.clans = [
    { id: 'a', name: 'Ember', color: '#FF6B9E', foundedAt: 0 },
    { id: 'b', name: 'Moss', color: '#00D8A1', foundedAt: 0 },
    { id: 'c', name: 'Stone', color: '#36C5F0', foundedAt: 0 },
  ]
  world.devotion = { faith: 100, fear: 100 }
  return world
}

describe('divine diplomacy', () => {
  it('gifts faith to warm a pair and records it', () => {
    const world = makeWorld()
    expect(giftClan(world, 'a', 'b')).toBe(true)
    expect(getRelation(world, 'a', 'b')).toBe(GIFT_AMOUNT)
    expect(world.devotion?.faith).toBe(100 - GIFT_COST)
    const entry = world.journal?.at(-1)
    expect(entry?.textKey).toBe('diplomacyGift')
    expect(formatJournalEntry(entry!)).toBe('You blessed the bond between the Ember clan and the Moss clan')
  })

  it('gifts only while the pair is below the alliance line', () => {
    const world = makeWorld()
    adjustRelation(world, 'a', 'b', ALLY_AT)
    expect(canGift(world, 'a', 'b')).toBe(false)
    expect(giftClan(world, 'a', 'b')).toBe(false)
    expect(world.devotion?.faith).toBe(100)
  })

  it('gifts only with faith to spend', () => {
    const world = makeWorld()
    world.devotion = { faith: GIFT_COST - 1, fear: 0 }
    expect(giftClan(world, 'a', 'b')).toBe(false)
    expect(getRelation(world, 'a', 'b')).toBe(0)
  })

  it('rejects dead, unknown and identical pairs', () => {
    const world = makeWorld()
    world.clans!.push({ id: 'gone', name: 'Gone', color: '#000', foundedAt: 0, extinctAt: 5 })
    for (const [a, b] of [['', 'b'], ['a', 'a'], ['a', 'missing'], ['a', 'gone']]) {
      expect(canGift(world, a, b)).toBe(false)
      expect(giftClan(world, a, b)).toBe(false)
      expect(canIncite(world, a, b)).toBe(false)
      expect(canBrokerPeace(world, a, b)).toBe(false)
    }
  })

  it('incites fear to push a pair toward war, and crossing logs both lines', () => {
    const world = makeWorld()
    adjustRelation(world, 'a', 'b', -40)
    expect(inciteClan(world, 'a', 'b')).toBe(true)
    expect(getRelation(world, 'a', 'b')).toBe(-40 + INCITE_AMOUNT)
    expect(world.devotion?.fear).toBe(100 - 10)
    const keys = (world.journal ?? []).map((entry) => entry.textKey)
    expect(keys).toContain('warDeclared')
    expect(keys).toContain('diplomacyIncite')
  })

  it('stops inciting at war and without fear', () => {
    const world = makeWorld()
    adjustRelation(world, 'a', 'b', -60)
    expect(canIncite(world, 'a', 'b')).toBe(false)

    adjustRelation(world, 'a', 'b', 50) // back above the war line
    world.devotion = { faith: 0, fear: 0 }
    expect(canIncite(world, 'a', 'b')).toBe(false)
    expect(inciteClan(world, 'a', 'b')).toBe(false)
  })

  it('brokers peace out of a war, dropping the war clock', () => {
    const world = makeWorld()
    adjustRelation(world, 'a', 'b', -70)
    world.scratchpad.warTimers = new Map([[pairKey('a', 'b'), 90]])
    expect(brokerPeace(world, 'a', 'b')).toBe(true)
    expect(getRelation(world, 'a', 'b')).toBe(PEACE_VALUE)
    expect(world.devotion?.faith).toBe(100 - PEACE_COST)
    expect(world.scratchpad.warTimers?.has(pairKey('a', 'b'))).toBe(false)
    expect(world.journal?.at(-1)?.textKey).toBe('diplomacyPeace')
  })

  it('brokers peace when no war clock exists', () => {
    const world = makeWorld()
    adjustRelation(world, 'a', 'b', -60)
    expect(world.scratchpad.warTimers).toBeUndefined()
    expect(brokerPeace(world, 'a', 'b')).toBe(true)
    expect(getRelation(world, 'a', 'b')).toBe(PEACE_VALUE)
  })

  it('brokers peace only during a war, with faith', () => {
    const world = makeWorld()
    adjustRelation(world, 'a', 'b', -10)
    expect(canBrokerPeace(world, 'a', 'b')).toBe(false)
    adjustRelation(world, 'a', 'b', -60)
    world.devotion = { faith: PEACE_COST - 1, fear: 0 }
    expect(canBrokerPeace(world, 'a', 'b')).toBe(false)
    expect(brokerPeace(world, 'a', 'b')).toBe(false)
  })

  it('lists living pairs, wars first and strongest next, capped', () => {
    const world = makeWorld()
    world.clans!.push(
      { id: 'd', name: 'Dune', color: '#FFC837', foundedAt: 0 },
      { id: 'e', name: 'Fern', color: '#84C270', foundedAt: 0 },
      { id: 'gone', name: 'Gone', color: '#000', foundedAt: 0, extinctAt: 5 },
    )
    adjustRelation(world, 'c', 'd', -60) // war
    adjustRelation(world, 'b', 'e', -60) // a second war, so the comparator sees one on each side
    adjustRelation(world, 'a', 'c', 20)  // friendly

    const pairs = diplomacyPairs(world)
    expect(pairs).toHaveLength(PAIR_CAP)
    expect(pairs.slice(0, 2).every((pair) => pair.stance === 'WAR')).toBe(true)
    expect(pairs.some((pair) => pair.a.id === 'gone' || pair.b.id === 'gone')).toBe(false)
  })

  it('returns nothing with fewer than two living clans', () => {
    const world = createMockWorld()
    world.clans = [{ id: 'a', name: 'Ember', color: '#FF6B9E', foundedAt: 0 }]
    expect(diplomacyPairs(world)).toEqual([])
    expect(diplomacyPairs(createMockWorld())).toEqual([])
  })
})
