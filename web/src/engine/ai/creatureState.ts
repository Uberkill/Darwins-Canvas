import type { Creature, CreatureMode, WorldState } from '../../types'
import type { PerceptionResult } from './perception'
import { isNightTime } from '../systems/EnvironmentSystem'
import { CARNIVORE_CATNAP_HUNGER, HERBIVORE_NIGHT_SLEEP_HUNGER } from '../../constants'

/**
 * creatureState.ts - the single owner of a creature's behaviour mode.
 *
 * Before this, `behavior`, `mood` and `intent` were written by Thoughts,
 * NavigationSystem, LifeSystem and Boids, and whichever ran last won. Now:
 * systems gather facts, this resolver picks one mode from a priority table,
 * and applyMode() is the only writer of the presentation fields.
 */
export const MODE_MIN_DWELL = 1.0

// Modes that may flicker; hysteresis keeps them for a moment before switching.
const STICKY_MODES: CreatureMode[] = ['WANDER', 'FORAGE', 'SLEEP']

export interface ModeFacts {
  drowning?: boolean
  herdSize?: number
}

/** Sleep eligibility, shared by the resolver (the only place that decides it). */
export function wantsToSleep(c: Creature, timeOfDay: number): boolean {
  if (c.health <= 50) return false
  const isNight = isNightTime(timeOfDay)
  if (isNight && c.diet !== 'CARNIVORE' && c.hunger > HERBIVORE_NIGHT_SLEEP_HUNGER) return true
  if (!isNight && c.diet === 'CARNIVORE' && c.hunger > CARNIVORE_CATNAP_HUNGER) return true
  return false
}

function findCareBaby(world: WorldState, c: Creature): Creature | null {
  if (!c.careTargetId) return null
  const baby = world.creatures.find((other) => other.id === c.careTargetId && other.health > 0)
  if (!baby) return null
  const dx = baby.x - c.x
  const dy = baby.y - c.y
  if (dx * dx + dy * dy > 400 * 400) return null
  return baby
}

/**
 * Priority table: FLEE > COURT > SLEEP > FORAGE > CARE > WANDER.
 * (Sleep outranks foraging as it always has; care only fills idle time.)
 */
export function pickMode(
  c: Creature,
  world: WorldState,
  perception: PerceptionResult | null,
  facts: ModeFacts = {},
): CreatureMode {
  if (facts.drowning || perception?.targetType === 'FLEE') return 'FLEE'
  if ((c.courtshipTimer ?? 0) > 0) return 'COURT'
  if ((c.careTimer ?? 0) <= 0 && wantsToSleep(c, world.timeOfDay)) return 'SLEEP'
  if (perception?.targetType) return 'FORAGE'
  if ((c.careTimer ?? 0) > 0 && findCareBaby(world, c)) return 'CARE'
  return 'WANDER'
}

/** Picks the mode, applying hysteresis to the flicker-prone ones. */
export function resolveMode(
  c: Creature,
  world: WorldState,
  perception: PerceptionResult | null,
  facts: ModeFacts = {},
): CreatureMode {
  const candidate = pickMode(c, world, perception, facts)
  const previous = c.mode
  const since = c.modeSince ?? -Infinity

  let mode = candidate
  if (previous && previous !== candidate &&
      STICKY_MODES.includes(previous) && STICKY_MODES.includes(candidate) &&
      world.totalTime - since < MODE_MIN_DWELL) {
    mode = previous
  }

  if (mode !== previous) c.modeSince = world.totalTime
  c.mode = mode
  return mode
}

/** The only writer of behavior / mood / intent. */
export function applyMode(
  c: Creature,
  world: WorldState,
  mode: CreatureMode,
  perception: PerceptionResult | null,
  facts: ModeFacts = {},
): void {
  switch (mode) {
    case 'FLEE':
      c.behavior = 'FLEEING'
      c.mood = 'SCARED'
      c.intent = facts.drowning ? 'Swimming for shore!' : 'Panicking! Running for my life!'
      break

    case 'COURT': {
      const mate = c.mateId ? world.creatures.find((other) => other.id === c.mateId) : undefined
      c.behavior = 'COURTING'
      c.mood = 'LOVE'
      c.intent = mate ? `Dancing with ${mate.name}!` : 'Looking for a partner...'
      break
    }

    case 'SLEEP':
      c.behavior = 'SLEEPING'
      c.mood = 'SLEEPY'
      c.intent = 'Sleeping...'
      break

    case 'FORAGE':
      c.behavior = 'FORAGING'
      switch (perception?.targetType) {
        case 'HUNTS_MEAT':
          c.mood = 'ANGRY'
          c.intent = 'Hunting prey!'
          break
        case 'HUNTS_SCAVENGE':
          c.mood = 'HUNGRY'
          c.intent = 'Found some delicious meat...'
          break
        case 'HUNTS_PLANT':
          c.mood = 'HUNGRY'
          c.intent = 'Looking for a snack...'
          break
        case 'LURE':
          c.mood = 'HAPPY'
          c.intent = 'Ooh, what is that?'
          break
        default:
          c.mood = 'HUNGRY'
          c.intent = 'Looking for food...'
      }
      break

    case 'CARE': {
      const baby = findCareBaby(world, c)
      if (perception) {
        perception.targetType = 'CARE'
        perception.targetX = baby?.x ?? c.x
        perception.targetY = baby?.y ?? c.y
        perception.targetId = baby?.id ?? null
      }
      c.behavior = 'CARING'
      c.mood = 'HAPPY'
      c.intent = 'Watching over my baby...'
      break
    }

    default:
      c.behavior = 'WANDERING'
      c.mood = 'HAPPY'
      c.intent = (facts.herdSize ?? 0) > 3 ? 'Following the herd' : 'Just wandering...'
  }

  // Emotional overlays on top of the base mood.
  if (c.eatingTimer > 0 && mode !== 'FLEE') c.mood = 'JOY'
  if ((c.griefTimer ?? 0) > 0) {
    c.mood = 'GRIEF'
    if (mode === 'WANDER') c.intent = 'I miss my partner...'
  }
}
