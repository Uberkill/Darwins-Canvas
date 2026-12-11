import { describe, it, expect } from 'vitest'
import { indexFromRatio, indexForTime } from './graphScrub'

describe('graphScrub', () => {
  it('maps ratios to the nearest index and clamps out-of-range input', () => {
    expect(indexFromRatio(0, 10)).toBe(0)
    expect(indexFromRatio(1, 10)).toBe(9)
    expect(indexFromRatio(0.5, 10)).toBe(5)
    expect(indexFromRatio(-1, 10)).toBe(0)
    expect(indexFromRatio(2, 10)).toBe(9)
  })

  it('handles degenerate lengths', () => {
    expect(indexFromRatio(0.5, 0)).toBe(-1)
    expect(indexFromRatio(0.5, 1)).toBe(0)
    expect(indexForTime([], 10)).toBe(-1)
  })

  it('finds the closest point in an ascending time series', () => {
    const times = [0, 10, 20, 30, 40]
    expect(indexForTime(times, 0)).toBe(0)
    expect(indexForTime(times, 12)).toBe(1)
    expect(indexForTime(times, 16)).toBe(2)
    expect(indexForTime(times, 33)).toBe(3)
    expect(indexForTime(times, 100)).toBe(4)
  })

  it('prefers the earlier point on an exact tie', () => {
    expect(indexForTime([0, 10], 5)).toBe(0)
  })
})
