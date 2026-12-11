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

  it('repairs optional fields instead of trusting their types', () => {
    const clean = sanitizeCreature({
      ...createMockCreature(),
      name: '',
      parentId: 7,
      drawingData: 42,
      direction: null,
      decals: 'nope',
      targetId: 5,
      intent: 9,
      bakedSprites: { IDLE: 'x' },
    })!
    expect(clean.name).toBe('Unknown')
    expect(clean.parentId).toBeNull()
    expect(clean.drawingData).toBe('')
    expect(clean.direction).toEqual({ vx: 0, vy: 0 })
    expect(clean.decals).toEqual([])
    expect(clean.targetId).toBeNull()
    expect(clean.intent).toBe('')
    expect(clean.bakedSprites).toBeUndefined()

    const withIds = sanitizeCreature({
      ...createMockCreature(),
      parentId: 'parent',
      targetId: 'prey',
      decals: [null],
    })!
    expect(withIds.parentId).toBe('parent')
    expect(withIds.targetId).toBe('prey')
    expect(withIds.decals).toEqual([])
  })

  it('rejects records with invalid identifiers or stats', () => {
    expect(sanitizeCreature({ ...createMockCreature(), id: '' })).toBeNull()
    expect(sanitizeCreature({ ...createMockCreature(), y: Infinity })).toBeNull()
    expect(sanitizeCreature({
      ...createMockCreature(),
      baseStats: { speed: NaN, sightRadius: 1, maxHealth: 1, renderScale: 1, damage: 1 },
    })).toBeNull()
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

  it('rejects plants that are not objects or have no valid position', () => {
    expect(sanitizePlant(null)).toBeNull()
    expect(sanitizePlant({ id: 'p', x: 1, y: NaN })).toBeNull()
  })
})
