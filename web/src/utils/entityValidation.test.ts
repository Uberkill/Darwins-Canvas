import { describe, it, expect } from 'vitest'
import { sanitizeCreature, sanitizePlant } from './entityValidation'
import { createMockCreature, createMockPlant } from '../test/factories'

describe('sanitizeCreature', () => {
  it('keeps a well-formed creature', () => {
    const c = createMockCreature({ id: 'c1', x: 120, y: 340 })
    const clean = sanitizeCreature(c)!
    expect(clean.id).toBe('c1')
    expect(clean.x).toBe(120)
    expect(clean.y).toBe(340)
    expect(clean.maxHealth).toBeGreaterThan(0)
  })

  it('rejects records that cannot be simulated', () => {
    expect(sanitizeCreature(null)).toBeNull()
    expect(sanitizeCreature({ id: 'a', x: 1, y: 1 })).toBeNull() // no baseStats
    expect(sanitizeCreature({ ...createMockCreature(), x: NaN })).toBeNull()
    expect(sanitizeCreature({
      ...createMockCreature(),
      baseStats: { speed: 1, sightRadius: 1, maxHealth: 0, renderScale: 1, damage: 1 },
    })).toBeNull() // maxHealth must be positive
  })

  it('repairs non-finite and out-of-range state', () => {
    const clean = sanitizeCreature({
      ...createMockCreature(),
      hunger: NaN,
      health: -5,
      maxAge: 0,
      stamina: 1e9,
      currentScale: NaN,
      direction: { vx: NaN, vy: 2 },
      decals: [{ type: 'EYE', style: 'CARNIVORE_EYE', x: 1, y: 2, scale: 3, rotation: 0 }, { type: 'NOPE' }],
    })!

    expect(clean.hunger).toBe(50)
    expect(clean.health).toBeGreaterThan(0)
    expect(clean.maxAge).toBe(300)
    expect(clean.stamina).toBeLessThanOrEqual(clean.maxStamina)
    expect(clean.currentScale).toBe(1)
    expect(clean.direction).toEqual({ vx: 0, vy: 2 })
    expect(clean.decals).toHaveLength(1)
  })

  it('defaults invalid enum traits instead of trusting them', () => {
    const clean = sanitizeCreature({
      ...createMockCreature(),
      size: 'ENORMOUS',
      movement: 'TELEPORT',
      diet: 'PHOTOSYNTHETIC',
    })!
    expect(clean.size).toBe('MEDIUM')
    expect(clean.movement).toBe('CRAWLER')
    expect(clean.diet).toBe('HERBIVORE')
  })
})

describe('sanitizePlant', () => {
  it('keeps a well-formed plant', () => {
    const clean = sanitizePlant(createMockPlant({ id: 'p1', x: 10, y: 20 }))!
    expect(clean.id).toBe('p1')
    expect(clean.type).toBe('PLANT')
  })

  it('rejects unplaceable records and repairs growth', () => {
    expect(sanitizePlant({ id: 'p', x: 'NaN', y: 1 })).toBeNull()
    expect(sanitizePlant({ x: 1, y: 1 })).toBeNull() // no id

    const clean = sanitizePlant({ id: 'p', x: 1, y: 1, type: 'MEAT', growthStage: 5 })!
    expect(clean.growthStage).toBe(1)
    expect(clean.type).toBe('MEAT')
  })
})
