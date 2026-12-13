import type { Creature, SkillId } from '../types'

/**
 * skills.ts - competence earned by doing, not assigned.
 *
 * A creature that builds becomes a better builder, one that mines reads rock
 * better, one that harvests plants wastes less of them. Levels are derived
 * from XP so a save only stores the raw number.
 */
export type WorkSkill = Extract<SkillId, 'BUILDER' | 'MINER' | 'FORAGER'>

export const SKILL_LEVEL_XP = 10
export const MAX_SKILL_LEVEL = 5

export const WORK_SKILLS: WorkSkill[] = ['BUILDER', 'MINER', 'FORAGER']

export const SKILL_NAMES: Record<WorkSkill, string> = {
  BUILDER: 'Builder',
  MINER: 'Miner',
  FORAGER: 'Forager',
}

export const SKILL_XP = {
  BUILD: 10,
  MINE: 3,
  GATHER: 2,
} as const

export function skillLevel(creature: Creature, skill: WorkSkill): number {
  const xp = creature.skills?.[skill] ?? 0
  return Math.min(MAX_SKILL_LEVEL, Math.floor(xp / SKILL_LEVEL_XP))
}

export function grantSkill(creature: Creature, skill: WorkSkill, xp: number): void {
  if (xp <= 0) return
  const skills = creature.skills ?? (creature.skills = {})
  skills[skill] = (skills[skill] ?? 0) + xp
}

/** The creature's strongest earned role, for the inspector. */
export function creatureRole(creature: Creature): { skill: WorkSkill; level: number } | undefined {
  let best: { skill: WorkSkill; level: number } | undefined
  for (const skill of WORK_SKILLS) {
    const level = skillLevel(creature, skill)
    if (level <= 0) continue
    if (!best || level > best.level) best = { skill, level }
  }
  return best
}

/** Builders raise structures 10% faster per level. */
export function buildSpeedMultiplier(creature: Creature): number {
  return 1 + skillLevel(creature, 'BUILDER') * 0.1
}

/** A practiced hand gets an extra unit every two levels. */
export function yieldBonus(creature: Creature, skill: 'MINER' | 'FORAGER'): number {
  return Math.floor(skillLevel(creature, skill) / 2)
}
