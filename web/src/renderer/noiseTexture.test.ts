import { describe, it, expect } from 'vitest'
import { createNoiseTexture } from './noiseTexture'

describe('createNoiseTexture', () => {
  it('is deterministic: two bakes of the same world are identical', () => {
    expect(createNoiseTexture()).toEqual(createNoiseTexture())
  })

  it('actually varies across the texture', () => {
    const data = createNoiseTexture()
    const values = new Set<number>()
    for (let i = 0; i < data.length; i += 4) values.add(data[i])
    expect(values.size).toBeGreaterThan(30)
  })

  it('keeps the grain nearly transparent', () => {
    const data = createNoiseTexture()
    for (let i = 3; i < data.length; i += 4) expect(data[i]).toBe(15)
  })
})
