import { describe, it, expect } from 'vitest'
import { getShadowAlphaStyle } from './drawCreature'

describe('getShadowAlphaStyle', () => {
  it('returns null once the shadow is too faint', () => {
    expect(getShadowAlphaStyle(80)).toBeNull()
    expect(getShadowAlphaStyle(1000)).toBeNull()
  })

  it('returns a full-strength style on the ground', () => {
    expect(getShadowAlphaStyle(0)).toBe('rgba(40, 32, 20, 0.28)')
  })

  it('fades as elevation rises', () => {
    const ground = getShadowAlphaStyle(0)!
    const high = getShadowAlphaStyle(50)!
    expect(ground).not.toBe(high)
  })

  it('reuses precomputed strings instead of building one per call', () => {
    // Both elevations round to the same bucket: identical string instance.
    expect(getShadowAlphaStyle(0)).toBe(getShadowAlphaStyle(1))
  })
})
