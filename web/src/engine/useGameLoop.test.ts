import { describe, it, expect } from 'vitest'
import { shouldDrawFrame } from './useGameLoop'

describe('shouldDrawFrame', () => {
  it('draws every frame while running', () => {
    expect(shouldDrawFrame(false, 1000, 999)).toBe(true)
    expect(shouldDrawFrame(false, 16, 0)).toBe(true)
  })

  it('throttles to ~10fps while paused', () => {
    expect(shouldDrawFrame(true, 50, 0)).toBe(false)
    expect(shouldDrawFrame(true, 100, 0)).toBe(true)
    expect(shouldDrawFrame(true, 199, 100)).toBe(false)
    expect(shouldDrawFrame(true, 200, 100)).toBe(true)
  })
})
