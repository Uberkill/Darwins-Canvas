import { describe, it, expect } from 'vitest'
import { perceive } from './perception'
import { createMockWorld, createMockCreature } from '../../test/factories'
import { SpatialGrid } from '../SpatialGrid'
import type { Creature } from '../../types'

function makeWorld(creatures: Creature[], over: Record<string, unknown> = {}) {
  const world = createMockWorld({ creatures, ...over } as Partial<ReturnType<typeof createMockWorld>>)
  world.scratchpad.spatialGrid = new SpatialGrid(world.worldWidth, world.worldHeight, 150)
  for (const c of creatures) world.scratchpad.spatialGrid.insertCreature(c)
  return world
}

describe('perceive', () => {
  it('is lured by a nearby lure it can reach', () => {
    const c = createMockCreature({ id: 'c', x: 1000, y: 1000, sightRadius: 300, hunger: 90 })
    const world = makeWorld([c], { activeLure: { x: 1100, y: 1100, timer: 2 } })

    const result = perceive(c, world, 0.1)

    expect(result.targetType).toBe('LURE')
    expect(result.targetId).toBe('LURE')
    expect(result.targetX).toBe(1100)
    expect(result.targetY).toBe(1100)
  })

  it('ignores a lure beyond its extended sight range', () => {
    const c = createMockCreature({ id: 'c', x: 1000, y: 1000, sightRadius: 100 })
    const world = makeWorld([c], { activeLure: { x: 2000, y: 2000, timer: 2 } })

    expect(perceive(c, world, 0.1).targetType).not.toBe('LURE')
  })

  it('cannot target prey hidden in a thicket', () => {    const hunter = createMockCreature({ id: 'hunter', diet: 'CARNIVORE', x: 150, y: 150, hunger: 50 })
    const prey = createMockCreature({ id: 'prey', diet: 'HERBIVORE', x: 250, y: 150 })
    const world = makeWorld([hunter, prey])
    // 5x5 cells at 100px: thicket over cell (2,1) where the prey stands.
    world.scratchpad.terrain = new Uint8Array(25).fill(2)
    world.scratchpad.terrainWidth = 5
    world.scratchpad.terrainHeight = 5
    world.scratchpad.terrain[1 * 5 + 2] = 4

    expect(perceive(hunter, world, 0.1).targetType).not.toBe('HUNTS_MEAT')

    // The hunter steps into a thicket too and can see it again.
    world.scratchpad.terrain[1 * 5 + 1] = 4
    expect(perceive(hunter, world, 0.1).targetType).toBe('HUNTS_MEAT')
  })

  it('stops hunting once well fed', () => {
    const sated = createMockCreature({ id: 'sated', diet: 'CARNIVORE', x: 150, y: 150, hunger: 70 })
    const prey = createMockCreature({ id: 'prey', diet: 'HERBIVORE', x: 250, y: 150 })
    const world = makeWorld([sated, prey])

    expect(perceive(sated, world, 0.1).targetType).not.toBe('HUNTS_MEAT')

    sated.hunger = 50
    expect(perceive(sated, world, 0.1).targetType).toBe('HUNTS_MEAT')
  })
})
