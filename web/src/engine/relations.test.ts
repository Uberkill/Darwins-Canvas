import { describe, expect, it } from 'vitest'
import {
  adjustRelation, areAtWar, getRelation, otherClanId, pairKey, pruneRelations, relationsOf,
  RELATION_CAP, RELATION_DECAY, RELATION_FRICTION, RELATION_MAX, RELATION_MIN, stance,
  tickRelations, TRADE_INTERVAL,
} from './relations'
import { createMockWorld } from '../test/factories'

function worldWithClans(...ids: string[]) {
  const world = createMockWorld()
  world.clans = ids.map((id) => ({ id, name: id, color: '#fff', foundedAt: 0 }))
  world.relations = []
  return world
}

describe('relations', () => {
  it('keeps one record per pair, whichever order it is asked in', () => {
    const world = worldWithClans('a', 'b')

    adjustRelation(world, 'b', 'a', 5)

    expect(world.relations).toEqual([{ a: 'a', b: 'b', value: 5 }])
    expect(getRelation(world, 'a', 'b')).toBe(5)
    expect(getRelation(world, 'b', 'a')).toBe(5)
    expect(getRelation(world, 'a', 'a')).toBe(RELATION_MAX)
  })

  it('clamps to the relation range', () => {
    const world = worldWithClans('a', 'b')

    expect(adjustRelation(world, 'a', 'b', 500)).toBe(RELATION_MAX)
    expect(adjustRelation(world, 'a', 'b', -500)).toBe(RELATION_MIN)
  })

  it('reads stances from the value', () => {
    expect(stance(80)).toBe('ALLY')
    expect(stance(50)).toBe('ALLY')
    expect(stance(20)).toBe('FRIENDLY')
    expect(stance(10)).toBe('NEUTRAL')
    expect(stance(-10)).toBe('NEUTRAL')
    expect(stance(-20)).toBe('WARY')
    expect(stance(-50)).toBe('WAR')
  })

  it('announces war once when a pair crosses the threshold', () => {
    const world = worldWithClans('a', 'b')
    world.journal = []

    adjustRelation(world, 'a', 'b', -49)
    expect(world.journal).toHaveLength(0)

    adjustRelation(world, 'a', 'b', -2)
    expect(world.journal![0].textKey).toBe('warDeclared')

    adjustRelation(world, 'a', 'b', -2)
    expect(world.journal).toHaveLength(1)
  })

  it('calls a strongly negative pair war', () => {
    const world = worldWithClans('a', 'b')
    adjustRelation(world, 'a', 'b', -60)

    expect(areAtWar(world, 'a', 'b')).toBe(true)
    expect(areAtWar(world, 'a', undefined)).toBe(false)
  })

  it('decays old grudges and forgets zero ties', () => {
    const world = worldWithClans('a', 'b')
    world.relations = [{ a: 'a', b: 'b', value: -RELATION_DECAY }]

    tickRelations(world)
    expect(world.relations![0].value).toBe(0)

    tickRelations(world)
    expect(world.relations).toEqual([])
  })

  it('lowers relations between crowded settlements', () => {
    const world = worldWithClans('a', 'b')
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 200, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]

    tickRelations(world)

    expect(getRelation(world, 'a', 'b')).toBe(RELATION_FRICTION)
  })

  it('trades between friendly settlements, balancing their stores', () => {
    const world = worldWithClans('a', 'b')
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 200, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]
    adjustRelation(world, 'a', 'b', 30)
    world.clans![0].stockpile = { wood: 10, stone: 0 }
    world.clans![1].stockpile = { wood: 0, stone: 8 }
    world.scratchpad.tradeTimers = new Map([[pairKey('a', 'b'), TRADE_INTERVAL - 1]])

    tickRelations(world)

    expect(world.clans![0].stockpile).toEqual({ wood: 9, stone: 1 })
    expect(world.clans![1].stockpile).toEqual({ wood: 1, stone: 7 })
  })

  it('trades allies two units at a time', () => {
    const world = worldWithClans('a', 'b')
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 200, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]
    world.relations = [{ a: 'a', b: 'b', value: 60 }]
    world.clans![0].stockpile = { wood: 10, stone: 0 }
    world.clans![1].stockpile = { wood: 0, stone: 0 }
    world.scratchpad.tradeTimers = new Map([[pairKey('a', 'b'), TRADE_INTERVAL - 1]])

    tickRelations(world)

    expect(world.clans![0].stockpile!.wood).toBe(8)
    expect(world.clans![1].stockpile!.wood).toBe(2)
  })

  it('does not trade with strangers', () => {
    const world = worldWithClans('a', 'b')
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 200, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]
    world.clans![0].stockpile = { wood: 10, stone: 0 }
    world.clans![1].stockpile = { wood: 0, stone: 0 }
    world.scratchpad.tradeTimers = new Map([[pairKey('a', 'b'), TRADE_INTERVAL - 1]])

    tickRelations(world)

    expect(world.clans![0].stockpile!.wood).toBe(10)
    expect(world.clans![1].stockpile!.wood).toBe(0)
  })

  it('keeps allies from border friction', () => {
    const world = worldWithClans('a', 'b')
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 200, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]
    world.relations = [{ a: 'a', b: 'b', value: 60 }]

    tickRelations(world)

    // No border friction for allies - only the slower friendship decay.
    expect(getRelation(world, 'a', 'b')).toBeCloseTo(60 - RELATION_DECAY / 2)
  })

  it('prunes pairs with an extinct clan', () => {
    const world = worldWithClans('a', 'b')
    world.clans![1].extinctAt = 5
    world.relations = [{ a: 'a', b: 'b', value: 30 }]

    pruneRelations(world)

    expect(world.relations).toEqual([])
  })

  it('caps the registry at the strongest ties', () => {
    const ids = Array.from({ length: 22 }, (_, i) => `c${i}`)
    const world = worldWithClans(...ids)

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) adjustRelation(world, ids[i], ids[j], 1)
    }

    expect(world.relations!.length).toBe(RELATION_CAP)
  })

  it('sorts a clan\'s ties by strength and names the other side', () => {
    const world = worldWithClans('a', 'b', 'c')
    adjustRelation(world, 'a', 'b', 20)
    adjustRelation(world, 'a', 'c', -70)

    const ties = relationsOf(world, 'a')

    expect(ties[0].value).toBe(-70)
    expect(otherClanId(ties[0], 'a')).toBe('c')
  })

  it("lets a peaceable clan's grudges fade twice as fast", () => {
    const world = worldWithClans('a', 'b')
    world.clans![0].tradition = 'PEACEFUL'
    world.relations = [{ a: 'a', b: 'b', value: -RELATION_DECAY * 3 }]

    tickRelations(world)

    // Normal decay would leave -2 steps; PEACEFUL takes 2 per tick.
    expect(world.relations![0].value).toBeCloseTo(-RELATION_DECAY)
  })

  it('wears relations down twice as fast around a war-like clan', () => {
    const world = worldWithClans('a', 'b')
    world.clans![1].tradition = 'WARLIKE'
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 200, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]

    tickRelations(world)

    expect(getRelation(world, 'a', 'b')).toBeCloseTo(RELATION_FRICTION * 2)
  })

  it('lets a trader clan trade without a prior friendship', () => {
    const world = worldWithClans('a', 'b')
    world.clans![0].tradition = 'TRADER'
    world.clans![0].stockpile = { wood: 10, stone: 10 }
    world.clans![1].stockpile = { wood: 0, stone: 0 }
    // Far enough apart not to rub (friction would push the pair below the
    // trade line), close enough to trade.
    world.structures = [
      { id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
      { id: 's2', type: 'NEST', x: 700, y: 100, clanId: 'b', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    ]

    for (let i = 0; i < TRADE_INTERVAL; i++) tickRelations(world)

    expect(world.clans![1].stockpile!.wood).toBeGreaterThan(0)
  })
})
