import { describe, it, expect } from 'vitest'
import { analyzeInk, inkModifiers, inkRadarPoints } from './inkStats'

function canvasData(width: number, height: number, paint: Array<[number, number]>): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (const [x, y] of paint) data[(y * width + x) * 4 + 3] = 255
  return data
}

describe('analyzeInk', () => {
  it('reads an empty canvas as neutral', () => {
    const analysis = analyzeInk(canvasData(10, 10, []), 10, 10)

    expect(analysis).toEqual({ inkVolume: 0, inkRatio: 1, coverage: 0 })
    expect(inkModifiers(analysis)).toEqual({ health: 1, speed: 1, drain: 1 })
  })

  it('measures volume, aspect ratio and coverage', () => {
    const analysis = analyzeInk(canvasData(10, 10, [[0, 0], [1, 0], [2, 0], [3, 0]]), 10, 10)

    expect(analysis.inkVolume).toBe(4)
    expect(analysis.inkRatio).toBe(4) // 4 wide, 1 tall
    expect(analysis.coverage).toBeCloseTo(0.04)
  })
})

describe('inkModifiers', () => {
  it('turns a dense blob into a slow tank', () => {
    const pixels: Array<[number, number]> = []
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) pixels.push([x, y])

    const mods = inkModifiers(analyzeInk(canvasData(10, 10, pixels), 10, 10))

    expect(mods.health).toBeGreaterThan(1)
    expect(mods.speed).toBeLessThan(1)
    expect(mods.drain).toBeGreaterThan(1)
  })

  it('turns a wide flat drawing into a fragile sprinter', () => {
    const pixels = Array.from({ length: 8 }, (_, x) => [x, 0] as [number, number])

    const mods = inkModifiers(analyzeInk(canvasData(10, 10, pixels), 10, 10))

    expect(mods.speed).toBeGreaterThan(1)
    expect(mods.health).toBeLessThan(1)
  })

  it('clamps extreme input', () => {
    expect(inkModifiers({ inkVolume: 100000, inkRatio: 100, coverage: 1 }))
      .toEqual({ health: 2, speed: 1, drain: 1.5 })
  })
})

describe('inkRadarPoints', () => {
  it('draws a symmetric triangle when neutral', () => {
    const points = inkRadarPoints({ health: 1, speed: 1, drain: 1 }).split(' ')

    expect(points).toHaveLength(3)
    // The HP vertex sits on the vertical axis, half-way up.
    expect(points[0]).toBe('60.0,35.0')
  })

  it('pushes the health vertex outward for a tank', () => {
    const neutral = inkRadarPoints({ health: 1, speed: 1, drain: 1 }).split(' ')[0]
    const tank = inkRadarPoints({ health: 4, speed: 1, drain: 1 }).split(' ')[0]

    expect(Number(tank.split(',')[1])).toBeLessThan(Number(neutral.split(',')[1]))
  })
})
