import { describe, expect, it } from 'vitest'
import { cameraViewport, mapToWorldPoint, mapTransform, worldToMapPoint } from './worldMap'
import { drawWorldMap } from './worldMapDraw'
import { createFakeContext } from '../test/fakeCanvas'
import { createMockCreature, createMockPlant, createMockWorld } from '../test/factories'

describe('worldMap', () => {
  it('fits and centres the world inside the canvas', () => {
    // 100x50 world in a 200x200 canvas: scale 2, vertically centred.
    const transform = mapTransform(100, 50, 200, 200)
    expect(transform.scale).toBe(2)
    expect(transform.offsetX).toBe(0)
    expect(transform.offsetY).toBe(50)
  })

  it('handles a degenerate world or canvas', () => {
    expect(mapTransform(0, 100, 200, 200).scale).toBe(0)
    expect(mapTransform(100, 100, 0, 200).scale).toBe(0)
    expect(mapTransform(-5, -5, 200, 200).worldWidth).toBe(0)
  })

  it('round-trips a world point through map space', () => {
    const transform = mapTransform(1000, 500, 400, 300)
    const map = worldToMapPoint(transform, 250, 125)
    const back = mapToWorldPoint(transform, map.x, map.y)
    expect(back.x).toBeCloseTo(250)
    expect(back.y).toBeCloseTo(125)
  })

  it('clamps traveller clicks to the world bounds', () => {
    const transform = mapTransform(1000, 500, 400, 300)
    expect(mapToWorldPoint(transform, -100, -100)).toEqual({ x: 0, y: 0 })
    const far = mapToWorldPoint(transform, 9999, 9999)
    expect(far.x).toBe(1000)
    expect(far.y).toBe(500)
  })

  it('returns the origin when the world has no size', () => {
    expect(mapToWorldPoint(mapTransform(0, 0, 100, 100), 50, 50)).toEqual({ x: 0, y: 0 })
  })

  it('computes the camera viewport in visual space', () => {
    const rect = cameraViewport(500, 250, 2, 800, 400)
    expect(rect).toEqual({ x: 300, y: 150, w: 400, h: 200 })
  })

  it('guards against a zero zoom', () => {
    const rect = cameraViewport(0, 0, 0, 100, 50)
    expect(rect.w).toBeGreaterThan(0)
    expect(rect.h).toBeGreaterThan(0)
  })
})

describe('drawWorldMap', () => {
  it('paints terrain, plants, structures, creatures and the camera frame', () => {
    const ctx = createFakeContext()
    const world = createMockWorld()
    world.scratchpad.terrain = new Uint8Array(4).fill(2)
    world.scratchpad.terrainWidth = 2
    world.scratchpad.terrainHeight = 2
    world.plants = [createMockPlant(), createMockPlant({ type: 'MEAT' })]
    world.structures = [{
      id: 's1', type: 'NEST', x: 100, y: 100, clanId: 'c',
      health: 1, maxHealth: 1, progress: 1, wood: 0,
    }]
    world.creatures = [createMockCreature(), createMockCreature({ diet: 'CARNIVORE' })]

    drawWorldMap(ctx, world, 400, 300, 800, 600)

    // Background, four terrain cells, two plants, one structure.
    expect(ctx.fillRect).toHaveBeenCalledTimes(1 + 4 + 2 + 1)
    expect(ctx.arc).toHaveBeenCalledTimes(2)
    expect(ctx.strokeRect).toHaveBeenCalledTimes(2)
  })
})
