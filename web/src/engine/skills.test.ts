import { describe, expect, it } from 'vitest'
import {
  buildSpeedMultiplier, creatureRole, grantSkill, MAX_SKILL_LEVEL, siegeMultiplier, skillLevel,
  SKILL_LEVEL_XP, yieldBonus,
} from './skills'
import { createMockCreature } from '../test/factories'

describe('skills', () => {
  it('derives levels from xp and caps them', () => {
    const creature = createMockCreature()
    expect(skillLevel(creature, 'BUILDER')).toBe(0)

    grantSkill(creature, 'BUILDER', SKILL_LEVEL_XP)
    expect(skillLevel(creature, 'BUILDER')).toBe(1)

    grantSkill(creature, 'BUILDER', SKILL_LEVEL_XP * 100)
    expect(skillLevel(creature, 'BUILDER')).toBe(MAX_SKILL_LEVEL)
  })

  it('ignores empty grants', () => {
    const creature = createMockCreature()

    grantSkill(creature, 'MINER', 0)

    expect(creature.skills).toBeUndefined()
  })

  it('names the strongest earned role', () => {
    const creature = createMockCreature()
    expect(creatureRole(creature)).toBeUndefined()

    grantSkill(creature, 'FORAGER', SKILL_LEVEL_XP)
    grantSkill(creature, 'MINER', SKILL_LEVEL_XP * 2)

    expect(creatureRole(creature)).toEqual({ skill: 'MINER', level: 2 })
  })

  it('turns levels into effects', () => {
    const creature = createMockCreature()
    grantSkill(creature, 'BUILDER', SKILL_LEVEL_XP * 2)
    grantSkill(creature, 'MINER', SKILL_LEVEL_XP * 2)

    expect(buildSpeedMultiplier(creature)).toBeCloseTo(1.2)
    expect(yieldBonus(creature, 'MINER')).toBe(1)
    expect(yieldBonus(creature, 'FORAGER')).toBe(0)
  })

  it('makes veteran guards hit harder', () => {
    const creature = createMockCreature()
    grantSkill(creature, 'GUARD', SKILL_LEVEL_XP * 2)

    expect(siegeMultiplier(creature)).toBeCloseTo(1.3)
  })
})
