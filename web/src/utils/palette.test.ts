import { describe, expect, it } from 'vitest'
import { DIET_COLORS, DIET_COLORS_SAFE, dietColor } from './palette'

describe('palette', () => {
  it('returns the standard colours by default', () => {
    expect(dietColor('HERBIVORE')).toBe(DIET_COLORS.HERBIVORE)
    expect(dietColor('CARNIVORE')).toBe(DIET_COLORS.CARNIVORE)
  })

  it('returns the safe set when asked', () => {
    expect(dietColor('HERBIVORE', true)).toBe(DIET_COLORS_SAFE.HERBIVORE)
    expect(dietColor('CARNIVORE', true)).toBe(DIET_COLORS_SAFE.CARNIVORE)
  })

  it('gives every diet a distinct colour in both sets', () => {
    expect(new Set(Object.values(DIET_COLORS)).size).toBe(3)
    expect(new Set(Object.values(DIET_COLORS_SAFE)).size).toBe(3)
  })

  it('falls back for an unknown diet', () => {
    expect(dietColor('PLANT')).toBe('#4A3B32')
  })
})
