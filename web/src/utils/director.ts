import type { Creature, WorldState } from '../types'
import type { WorldDigest } from './worldDigest'

/**
 * director.ts - the situational narrator.
 *
 * Pure candidate generation from the world state; the hook decides what to
 * show and enforces cooldowns. Every prompt is advisory, never a penalty.
 */
export interface DirectorCandidate {
  id: string
  text: string
  priority: number
  creatureId?: string
  cooldownSeconds: number
}

export interface DirectorContext {
  creatures: Creature[]
  digest: WorldDigest
  weather: WorldState['weather']
  time: number
  cooldowns: Record<string, number>
}

export function collectDirectorCandidates(context: DirectorContext): DirectorCandidate[] {
  const { creatures, digest } = context
  const candidates: DirectorCandidate[] = []

  const starving = creatures
    .filter((creature) => creature.health > 0 && creature.hunger <= 15)
    .sort((a, b) => a.hunger - b.hunger)[0]
  if (starving) {
    candidates.push({
      id: 'starving',
      text: `${starving.name} is starving - feed it, or let nature decide.`,
      priority: 3,
      creatureId: starving.id,
      cooldownSeconds: 90,
    })
  }

  const dietChecks: [string, string, number][] = [
    ['herbivore-risk', 'Herbivores', digest.herbivores],
    ['carnivore-risk', 'Carnivores', digest.carnivores],
    ['omnivore-risk', 'Omnivores', digest.omnivores],
  ]
  for (const [id, label, count] of dietChecks) {
    if (count > 0 && count <= 2) {
      candidates.push({
        id,
        text: `${label} are down to ${count}. The food chain may collapse.`,
        priority: 4,
        cooldownSeconds: 120,
      })
    }
  }

  if (context.weather === 'DROUGHT') {
    candidates.push({
      id: 'drought',
      text: 'Drought - plants are barely growing.',
      priority: 1,
      cooldownSeconds: 180,
    })
  }

  if (digest.total >= 60) {
    candidates.push({
      id: 'crowded',
      text: 'The terrarium is getting crowded.',
      priority: 1,
      cooldownSeconds: 180,
    })
  }

  if (digest.grade === 'S') {
    candidates.push({
      id: 'thriving',
      text: 'A thriving ecosystem - can you keep it there?',
      priority: 2,
      cooldownSeconds: 240,
    })
  }

  // The grade drops when one species dominates; say so instead of leaving the
  // player staring at a D with a full terrarium.
  if (digest.grade === 'D' && digest.total >= 20) {
    candidates.push({
      id: 'low-diversity',
      text: 'One species is taking over - the ecosystem is fragile.',
      priority: 2,
      cooldownSeconds: 150,
    })
  }

  // Point sandbox players at the directed modes once they have settled in.
  if (context.time >= 180) {
    candidates.push({
      id: 'try-expeditions',
      text: 'Want a goal? Expeditions on the title screen add challenges and scores.',
      priority: 0,
      cooldownSeconds: 900,
    })
  }

  return candidates
}

/** Highest-priority candidate that is off cooldown. */
export function pickDirectorPrompt(context: DirectorContext): DirectorCandidate | null {
  const available = collectDirectorCandidates(context)
    .filter((candidate) => (context.cooldowns[candidate.id] ?? 0) <= context.time)
  if (available.length === 0) return null
  return available.sort((a, b) => b.priority - a.priority)[0]
}
