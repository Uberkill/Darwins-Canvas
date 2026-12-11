import { describe, it, expect } from 'vitest'
import { findBoss } from './bossUtils'
import { createMockWorld, createMockCreature } from '../test/factories'

describe('findBoss', () => {
  it('returns null without bosses', () => {
    expect(findBoss(createMockWorld({ creatures: [createMockCreature({ level: 4 })] }))).toBeNull()
  })

  it('picks the highest level', () => {
    const world = createMockWorld({
      creatures: [
        createMockCreature({ id: 'low', level: 5 }),
        createMockCreature({ id: 'high', level: 7 }),
      ],
    })

    expect(findBoss(world)?.id).toBe('high')
  })

  it('breaks level ties by health ratio', () => {
    const world = createMockWorld({
      creatures: [
        createMockCreature({ id: 'hurt', level: 5, health: 20, maxHealth: 100 }),
        createMockCreature({ id: 'fresh', level: 5, health: 90, maxHealth: 100 }),
      ],
    })

    expect(findBoss(world)?.id).toBe('fresh')
  })

  it('ignores the dead', () => {
    const world = createMockWorld({ creatures: [createMockCreature({ level: 9, health: 0 })] })

    expect(findBoss(world)).toBeNull()
  })
})
