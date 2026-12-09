import type { Creature } from '../types'

/**
 * worldDigest.ts - pure summary of the living world.
 *
 * Used by the postcard caption today and by the biodiversity HUD and
 * scenario conditions later. No engine imports, no side effects.
 */
export type BiodiversityGrade = 'S' | 'A' | 'B' | 'C' | 'D'

export interface WorldDigest {
  total: number
  herbivores: number
  carnivores: number
  omnivores: number
  clusters: number
  biodiversity: number
  grade: BiodiversityGrade
  maxGeneration: number
  avgLevel: number
}

/** diet x movement x size = 3 x 3 x 3 possible clusters. */
export const MAX_CLUSTERS = 27

export function clusterKey(creature: Pick<Creature, 'diet' | 'movement' | 'size'>): string {
  return `${creature.diet}|${creature.movement}|${creature.size}`
}

/**
 * Shannon entropy in nats over the creature clusters. 0 when everything is
 * identical, ln(27) ~ 3.30 when all 27 clusters are evenly represented.
 */
export function biodiversityIndex(creatures: Creature[]): number {
  const n = creatures.length
  if (n === 0) return 0

  const counts = new Map<string, number>()
  for (const creature of creatures) {
    const key = clusterKey(creature)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  let entropy = 0
  for (const count of counts.values()) {
    const p = count / n
    entropy -= p * Math.log(p)
  }
  return entropy
}

export function gradeForBiodiversity(entropy: number): BiodiversityGrade {
  if (entropy >= 2.5) return 'S'
  if (entropy >= 2.0) return 'A'
  if (entropy >= 1.5) return 'B'
  if (entropy >= 0.7) return 'C'
  return 'D'
}

const GRADE_RANK: Record<BiodiversityGrade, number> = { D: 0, C: 1, B: 2, A: 3, S: 4 }

/** Numeric rank for comparing grades ("at least B"). */
export function gradeRank(grade: BiodiversityGrade): number {
  return GRADE_RANK[grade]
}

export function digestWorld(creatures: Creature[]): WorldDigest {
  let herbivores = 0
  let carnivores = 0
  let omnivores = 0
  let maxGeneration = 1
  let levelSum = 0
  const clusters = new Set<string>()

  for (const creature of creatures) {
    if (creature.diet === 'CARNIVORE') carnivores++
    else if (creature.diet === 'OMNIVORE') omnivores++
    else herbivores++

    if ((creature.generation ?? 1) > maxGeneration) maxGeneration = creature.generation
    levelSum += creature.level ?? 1
    clusters.add(clusterKey(creature))
  }

  const total = creatures.length
  const biodiversity = biodiversityIndex(creatures)

  return {
    total,
    herbivores,
    carnivores,
    omnivores,
    clusters: clusters.size,
    biodiversity,
    grade: gradeForBiodiversity(biodiversity),
    maxGeneration,
    avgLevel: total === 0 ? 0 : levelSum / total,
  }
}
