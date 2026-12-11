import { describe, it, expect } from 'vitest'
import { TerrainGenerator } from './terrainGenerator'

/** Same LCG the engine tests use, so runs are reproducible. */
function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('TerrainGenerator', () => {
  it('chaos is deterministic for the same seed', async () => {
    const a = await TerrainGenerator.generateAsync(32, 32, 'chaos', () => {}, () => false, seeded(42))
    const b = await TerrainGenerator.generateAsync(32, 32, 'chaos', () => {}, () => false, seeded(42))

    expect(a).toEqual(b)
    expect(new Set(a).size).toBeGreaterThan(1) // not a constant map
  })

  it('pangaea is deterministic for the same seed', async () => {
    const a = await TerrainGenerator.generateAsync(24, 24, 'pangaea', () => {}, () => false, seeded(7))
    const b = await TerrainGenerator.generateAsync(24, 24, 'pangaea', () => {}, () => false, seeded(7))

    expect(a).toEqual(b)
  })

  it('pangaea forces the map edges to water', async () => {
    const terrain = (await TerrainGenerator.generateAsync(
      24, 24, 'pangaea', () => {}, () => false, seeded(3),
    ))!

    for (let i = 0; i < 24; i++) {
      expect(terrain[i]).toBe(0) // top row
      expect(terrain[(23 * 24) + i]).toBe(0) // bottom row
      expect(terrain[i * 24]).toBe(0) // left column
      expect(terrain[i * 24 + 23]).toBe(0) // right column
    }
  })

  it('returns null when aborted', async () => {
    const result = await TerrainGenerator.generateAsync(
      24, 24, 'pangaea', () => {}, () => true, seeded(3),
    )
    expect(result).toBeNull()
  })

  it('reports progress before finishing', async () => {
    const rows: number[] = []
    await TerrainGenerator.generateAsync(
      16, 16, 'pangaea',
      (_terrain, rowsDone) => rows.push(rowsDone),
      () => false,
      seeded(5),
    )
    expect(rows.length).toBeGreaterThan(0)
    expect(Math.max(...rows)).toBeGreaterThanOrEqual(13)
  })
})

describe('TerrainGenerator map variants', () => {
  it('generates the archipelago and great-lakes variants', async () => {
    const islands = await TerrainGenerator.generateAsync(24, 24, 'archipelago', () => {}, () => false, seeded(11))
    const lakes = await TerrainGenerator.generateAsync(24, 24, 'great-lakes', () => {}, () => false, seeded(11))

    expect(islands).not.toEqual(lakes)
    expect(new Set(islands).size).toBeGreaterThan(1)
    expect(new Set(lakes).size).toBeGreaterThan(1)
  })

  it('is deterministic per seed for both variants', async () => {
    for (const type of ['archipelago', 'great-lakes'] as const) {
      const a = await TerrainGenerator.generateAsync(16, 16, type, () => {}, () => false, seeded(5))
      const b = await TerrainGenerator.generateAsync(16, 16, type, () => {}, () => false, seeded(5))
      expect(a).toEqual(b)
    }
  })
})
