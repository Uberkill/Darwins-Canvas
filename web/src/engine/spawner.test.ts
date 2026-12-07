import { describe, it, expect, afterEach } from 'vitest'
import { tickPlantSpawner } from './spawner'
import { createMockWorld, createMockPlant } from '../test/factories'
import { getPlantCap } from '../constants'
import { setRandomFn } from './random'

function worldWithTerrain(value: number, tw = 10, th = 10) {
  const world = createMockWorld({ worldWidth: tw * 100, worldHeight: th * 100 })
  world.scratchpad.terrain = new Uint8Array(tw * th).fill(value)
  world.scratchpad.terrainWidth = tw
  world.scratchpad.terrainHeight = th
  return world
}

describe('tickPlantSpawner', () => {
  afterEach(() => setRandomFn(Math.random))

  it('never spawns plants in water', () => {
    const world = worldWithTerrain(0)
    for (let i = 0; i < 100; i++) {
      world.plantSpawnTimer = 0
      tickPlantSpawner(world, 1)
    }
    expect(world.plants.length).toBe(0)
  })

  it('spawns plants on grass', () => {
    const world = worldWithTerrain(2)
    world.plantSpawnTimer = 0
    tickPlantSpawner(world, 1)
    expect(world.plants.length).toBe(1)
  })

  it('treats dirt as fertile but less so than grass', () => {
    setRandomFn(() => 0.5)
    const world = worldWithTerrain(1)
    world.plantSpawnTimer = 0
    tickPlantSpawner(world, 1)
    expect(world.plants.length).toBe(0) // 0.5 > 0.3 fertility

    setRandomFn(() => 0.1)
    world.plantSpawnTimer = 0
    tickPlantSpawner(world, 1)
    expect(world.plants.length).toBe(1) // 0.1 <= 0.3 fertility
  })

  it('does not count carrion toward the plant cap', () => {
    const world = worldWithTerrain(2)
    const cap = getPlantCap(world.worldWidth, world.worldHeight)
    world.plants = Array.from({ length: cap }, (_, i) =>
      createMockPlant({ id: `meat_${i}`, type: 'MEAT', x: 10, y: 10 })
    )
    world.plantSpawnTimer = 0

    tickPlantSpawner(world, 1)

    expect(world.plants.filter(p => p.type === 'PLANT').length).toBe(1)
  })

  it('rots carrion away over time', () => {
    const world = createMockWorld()
    world.plants = [createMockPlant({ id: 'old_meat', type: 'MEAT', growthStage: 0.001 })]

    tickPlantSpawner(world, 1)

    expect(world.scratchpad.deletedPlantIds.has('old_meat')).toBe(true)
  })
})
