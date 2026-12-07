import { describe, it, expect } from 'vitest'
import { getBakeScale } from './math2_5d'

describe('getBakeScale', () => {
  it('keeps full resolution when the world fits within the cap', () => {
    expect(getBakeScale(1920, 1080, 2048)).toBe(1)
    expect(getBakeScale(2048, 512, 2048)).toBe(1)
  })

  it('caps the longest edge on oversized worlds', () => {
    expect(getBakeScale(3840, 5400, 2048)).toBeCloseTo(2048 / 5400)
    expect(getBakeScale(5400, 3840, 2048)).toBeCloseTo(2048 / 5400)
  })

  it('falls back to full resolution on invalid input', () => {
    expect(getBakeScale(NaN, 1000, 2048)).toBe(1)
    expect(getBakeScale(1000, Infinity, 2048)).toBe(1)
    expect(getBakeScale(4000, 4000, 0)).toBe(1)
  })
})
