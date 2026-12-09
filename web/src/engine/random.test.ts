import { describe, it, expect, afterEach } from 'vitest'
import { random, seedSession, resetRandom, hashSeed } from './random'

describe('random', () => {
  afterEach(() => resetRandom())

  it('replays the same sequence for the same seed', () => {
    seedSession(42)
    const first = Array.from({ length: 5 }, () => random())
    seedSession(42)
    const second = Array.from({ length: 5 }, () => random())
    expect(second).toEqual(first)
  })

  it('produces a different sequence for a different seed', () => {
    seedSession(1)
    const first = Array.from({ length: 5 }, () => random())
    seedSession(2)
    const second = Array.from({ length: 5 }, () => random())
    expect(second).not.toEqual(first)
  })

  it('stays inside [0, 1)', () => {
    seedSession(7)
    for (let i = 0; i < 100; i++) {
      const value = random()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it('hashes strings into stable unsigned 32-bit seeds', () => {
    expect(hashSeed('daily:2026-12-09')).toBe(hashSeed('daily:2026-12-09'))
    expect(hashSeed('daily:2026-12-09')).not.toBe(hashSeed('daily:2026-12-10'))
    const seed = hashSeed('anything')
    expect(seed).toBeGreaterThanOrEqual(0)
    expect(seed).toBeLessThanOrEqual(0xFFFFFFFF)
    expect(Number.isInteger(seed)).toBe(true)
  })
})
