import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { hashTerrainCells, TerrainBaker } from './terrainBaker'
import { createFakeContext, stubCanvasContext } from '../test/fakeCanvas'
import { createMockWorld } from '../test/factories'

describe('hashTerrainCells', () => {
  const cells = new Uint8Array([0, 1, 2, 3])

  it('is stable for identical input', () => {
    expect(hashTerrainCells(cells, 2, 2, 1000, 800))
      .toBe(hashTerrainCells(new Uint8Array([0, 1, 2, 3]), 2, 2, 1000, 800))
  })

  it('changes when a single cell changes', () => {
    expect(hashTerrainCells(cells, 2, 2, 1000, 800))
      .not.toBe(hashTerrainCells(new Uint8Array([0, 1, 2, 4]), 2, 2, 1000, 800))
  })

  it('changes when the world dimensions change', () => {
    expect(hashTerrainCells(cells, 2, 2, 1000, 800))
      .not.toBe(hashTerrainCells(cells, 2, 2, 2000, 800))
    expect(hashTerrainCells(cells, 2, 2, 1000, 800))
      .not.toBe(hashTerrainCells(cells, 2, 2, 1000, 1600))
  })
})

describe('TerrainBaker', () => {
  let ctx: CanvasRenderingContext2D

  beforeEach(() => {
    ctx = createFakeContext()
    stubCanvasContext(ctx)
  })

  afterEach(() => {
    document.getElementById('terrain-svg-filters')?.remove()
    vi.restoreAllMocks()
  })

  const terrainWorld = (cells: number[], over: Record<string, unknown> = {}) => {
    const world = createMockWorld({ worldWidth: 1000, worldHeight: 800, ...over })
    world.scratchpad.terrain = new Uint8Array(cells)
    world.scratchpad.terrainWidth = 2
    world.scratchpad.terrainHeight = 2
    return world
  }

  const drawImageCalls = () => (ctx.drawImage as any).mock.calls.length

  it('draws the baked canvas into the world', () => {
    new TerrainBaker().drawTo(ctx, 500, 400)

    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 500, 400)
  })

  it('injects the SVG filter once and removes it on dispose', () => {
    const first = new TerrainBaker()
    new TerrainBaker()
    expect(document.querySelectorAll('#terrain-svg-filters')).toHaveLength(1)

    first.dispose()

    expect(document.getElementById('terrain-svg-filters')).toBeNull()
  })

  it('paints a fallback floor when terrain is missing', () => {
    const baker = new TerrainBaker()

    baker.bake(createMockWorld({ worldWidth: 1000, worldHeight: 800 }))

    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 1000, 800)
    expect(baker.baked).toBe(true)
  })

  it('caps the bake resolution for huge worlds', () => {
    new TerrainBaker().bake(createMockWorld({ worldWidth: 10000, worldHeight: 5000 }))

    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 2560, 1280)
  })

  it('bakes every terrain layer with the SVG filter path', () => {
    const baker = new TerrainBaker()

    baker.bake(terrainWorld([0, 1, 2, 3]))

    // Three layers: threshold draw + two filtered draws (bevel + shadow) each.
    expect(drawImageCalls()).toBe(9)
    expect(baker.baked).toBe(true)
    expect((ctx as any).filter).toContain('drop-shadow')
  })

  it('falls back to flat fills without ctx.filter', () => {
    (ctx as any).filter = undefined

    new TerrainBaker().bake(terrainWorld([0, 1, 2, 3]))

    expect(drawImageCalls()).toBe(6)
  })

  it('skips layers with no cells', () => {
    new TerrainBaker().bake(terrainWorld([0, 0, 0, 0]))

    expect(ctx.drawImage).not.toHaveBeenCalled()
  })

  it('bakes the thicket layer', () => {
    new TerrainBaker().bake(terrainWorld([4, 4, 4, 4]))

    // Four layers now, three draws each.
    expect(drawImageCalls()).toBe(12)
  })

  it('reuses the bake for unchanged terrain and rebakes after invalidate', () => {
    const world = terrainWorld([0, 1, 2, 3])
    const baker = new TerrainBaker()
    baker.bake(world)
    const count = drawImageCalls()

    baker.bake(world)
    expect(drawImageCalls()).toBe(count)

    baker.invalidate()
    expect(baker.baked).toBe(false)
    baker.bake(world)
    expect(drawImageCalls()).toBeGreaterThan(count)
  })

  it('shrinks the SVG blur with the bake scale', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.id = 'terrain-svg-filters'
    const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter')
    filter.id = 'terrain-metaball-filter'
    const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur')
    filter.appendChild(blur)
    svg.appendChild(filter)
    document.body.appendChild(svg)

    new TerrainBaker().bake(terrainWorld([0, 1, 2, 3], { worldWidth: 10000, worldHeight: 5000 }))

    expect(blur.getAttribute('stdDeviation')).toBe(String(15 * (2560 / 10000)))
  })
})
