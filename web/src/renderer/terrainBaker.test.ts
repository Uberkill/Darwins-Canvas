import { describe, it, expect } from 'vitest'
import { hashTerrainCells } from './terrainBaker'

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
