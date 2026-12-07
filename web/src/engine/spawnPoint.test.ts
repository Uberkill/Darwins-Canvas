import { describe, it, expect, afterEach } from 'vitest'
import { findLandSpawnPoint } from './spawnPoint'
import { createMockWorld } from '../test/factories'
import { setRandomFn } from './random'
import { TERRAIN_CELL_SIZE } from './worldRef'

function terrainOf(tw: number, th: number, landCells: Array<[number, number]>): Uint8Array {
  const terrain = new Uint8Array(tw * th) // all water
  for (const [x, y] of landCells) terrain[y * tw + x] = 2
  return terrain
}

describe('findLandSpawnPoint', () => {
  afterEach(() => {
    setRandomFn(Math.random)
  })

  it('returns the center when no terrain data exists', () => {
    const world = createMockWorld()
    const { x, y } = findLandSpawnPoint(world)
    expect(x).toBe(world.worldWidth / 2)
    expect(y).toBe(world.worldHeight / 2)
  })

  it('avoids water cells', () => {
    setRandomFn(() => 0) // samples the top-left corner, which is water below
    const tw = 10
    const th = 10
    const world = createMockWorld({
      worldWidth: tw * TERRAIN_CELL_SIZE,
      worldHeight: th * TERRAIN_CELL_SIZE,
    })
    world.scratchpad.terrain = terrainOf(tw, th, [[9, 9]]) // only the bottom-right cell is land
    world.scratchpad.terrainWidth = tw
    world.scratchpad.terrainHeight = th

    const { x, y } = findLandSpawnPoint(world)
    const px = Math.floor(x / TERRAIN_CELL_SIZE)
    const py = Math.floor(y / TERRAIN_CELL_SIZE)
    expect(world.scratchpad.terrain![py * tw + px]).not.toBe(0)
  })

  it('stays inside the world bounds', () => {
    const tw = 4
    const th = 4
    const world = createMockWorld({
      worldWidth: tw * TERRAIN_CELL_SIZE,
      worldHeight: th * TERRAIN_CELL_SIZE,
    })
    world.scratchpad.terrain = terrainOf(tw, th, [[2, 2]])
    world.scratchpad.terrainWidth = tw
    world.scratchpad.terrainHeight = th

    for (let i = 0; i < 20; i++) {
      const { x, y } = findLandSpawnPoint(world)
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(world.worldWidth)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(world.worldHeight)
    }
  })
})
