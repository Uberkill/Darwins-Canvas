import { describe, it, expect } from 'vitest'
import { getTerrainAt, findLandDirection, isHiddenInThicket } from './terrainQuery'
import { createMockWorld } from '../test/factories'

function makeWorld(terrain: number[], tw = 5, th = 5) {
  const world = createMockWorld({ worldWidth: tw * 100, worldHeight: th * 100 })
  world.scratchpad.terrain = Uint8Array.from(terrain)
  world.scratchpad.terrainWidth = tw
  world.scratchpad.terrainHeight = th
  return world
}

describe('terrainQuery', () => {
  it('returns null without terrain data', () => {
    const world = createMockWorld()
    expect(getTerrainAt(world, 10, 10)).toBeNull()
    expect(findLandDirection(world, 10, 10)).toBeNull()
  })

  it('reads the cell under a position', () => {
    const world = makeWorld(new Array(25).fill(0))
    world.scratchpad.terrain![1 * 5 + 2] = 2 // cell (2,1) is grass
    expect(getTerrainAt(world, 250, 150)).toBe(2)
    expect(getTerrainAt(world, 50, 50)).toBe(0)
  })

  it('returns null on land', () => {
    const world = makeWorld(new Array(25).fill(1))
    expect(findLandDirection(world, 250, 250)).toBeNull()
  })

  it('points to the nearest shore as a unit vector', () => {
    // All water except the left column.
    const terrain = new Array(25).fill(0)
    for (let y = 0; y < 5; y++) terrain[y * 5 + 0] = 1
    const world = makeWorld(terrain)

    const dir = findLandDirection(world, 350, 250)
    expect(dir).not.toBeNull()
    expect(dir!.vx).toBeLessThan(0)
    expect(Math.abs(dir!.vy)).toBeLessThan(Math.abs(dir!.vx))
    expect(Math.hypot(dir!.vx, dir!.vy)).toBeCloseTo(1, 5)
  })

  it('finds a shore far beyond the old radius by default', () => {
    // 20x20 water with a land column on the left: the far side is 19 cells away.
    const terrain = new Array(400).fill(0)
    for (let y = 0; y < 20; y++) terrain[y * 20] = 1
    const world = makeWorld(terrain, 20, 20)

    const dir = findLandDirection(world, 1950, 1050)

    expect(dir).not.toBeNull()
    expect(dir!.vx).toBeLessThan(0)
  })

  it('gives up when no land is within the search radius', () => {
    const terrain = new Array(49).fill(0) // 7x7 water
    const world = makeWorld(terrain, 7, 7)

    expect(findLandDirection(world, 350, 350, 2)).toBeNull()

    world.scratchpad.terrain![3 * 7 + 0] = 1 // land three cells west
    expect(findLandDirection(world, 350, 350, 2)).toBeNull()
    expect(findLandDirection(world, 350, 350, 3)).not.toBeNull()
  })

  it('hides a creature in a thicket from viewers outside one', () => {
    const terrain = new Array(25).fill(2) // all grass
    terrain[2 * 5 + 2] = 4 // thicket at cell (2,2)
    const world = makeWorld(terrain)

    // Target in the bush, viewer on open grass: hidden.
    expect(isHiddenInThicket(world, 250, 250, 50, 50)).toBe(true)
    // Viewer also in a thicket: sees it.
    expect(isHiddenInThicket(world, 250, 250, 250, 250)).toBe(false)
    // Target not in a thicket: never hidden.
    expect(isHiddenInThicket(world, 50, 50, 250, 250)).toBe(false)
  })
})
