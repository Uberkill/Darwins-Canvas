import { beforeEach, describe, expect, it } from 'vitest'
import { buyPower, canBuyPower, hasPower, POWER_NODES, powerNode, powerResource } from './powers'
import { createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

describe('powers', () => {
  let world: WorldState

  beforeEach(() => {
    world = createMockWorld()
    world.powers = []
  })

  it('describes two branches of three tiers', () => {
    expect(POWER_NODES.filter((node) => node.branch === 'FAITH')).toHaveLength(3)
    expect(POWER_NODES.filter((node) => node.branch === 'FEAR')).toHaveLength(3)
    expect(powerResource(powerNode('kind-hands')!)).toBe('faith')
    expect(powerResource(powerNode('war-drums')!)).toBe('fear')
    expect(powerNode('warband')?.requires).toBe('long-night')
  })

  it('buys a first-tier power with the right devotion', () => {
    world.devotion = { faith: 30, fear: 0 }

    expect(canBuyPower(world, powerNode('kind-hands')!)).toBe(true)
    expect(buyPower(world, 'kind-hands')).toBe(true)

    expect(hasPower(world, 'kind-hands')).toBe(true)
    expect(world.devotion.faith).toBe(5)
    expect(buyPower(world, 'kind-hands')).toBe(false)
  })

  it('refuses an unaffordable, out-of-order or unknown power', () => {
    world.devotion = { faith: 100, fear: 0 }

    expect(buyPower(world, 'deep-roots')).toBe(false) // needs Kind Hands
    expect(buyPower(world, 'war-drums')).toBe(false) // needs fear
    expect(buyPower(world, 'unknown' as never)).toBe(false)
  })
})
