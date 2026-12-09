import type { Creature, WorldState } from '../../types'
import type { PerceptionResult } from './perception'
import { SPEECH_COOLDOWN, SPEECH_DURATION } from '../../constants'
import { isPathBlockedByWater } from '../terrainQuery'

/**
 * targeting.ts - memory on top of perception: target commitment, food memory
 * and parental care. Pure state updates on the creature and the world's
 * transient scratchpad maps; no rendering concerns.
 */
export function applyTargeting(c: Creature, world: WorldState, result: PerceptionResult): void {
  const isPanicking = c.panicTimer > 0
  const sightSq = c.sightRadius * c.sightRadius

  // Target commitment (hysteresis): keep chasing the same creature for a short
  // window instead of re-deciding every tick. A panic always overrides.
  const locks = world.scratchpad.targetLock ?? (world.scratchpad.targetLock = new Map())
  const previous = locks.get(c.id)
  if (previous && world.totalTime < previous.until && previous.ref.health > 0 &&
      !world.scratchpad.deletedCreatureIds.has(previous.ref.id)) {
    const dx = previous.ref.x - c.x
    const dy = previous.ref.y - c.y
    if (dx * dx + dy * dy < sightSq) {
      const keepFlee = previous.kind === 'FLEE' && result.targetType !== 'FLEE'
      const keepHunt = previous.kind === 'HUNTS_MEAT' && !isPanicking && c.hunger < 85 &&
        result.targetType !== 'FLEE' &&
        (c.movement === 'HOPPER' || !isPathBlockedByWater(world, c.x, c.y, previous.ref.x, previous.ref.y))
      if (keepFlee || keepHunt) {
        result.targetType = previous.kind
        result.targetX = previous.ref.x
        result.targetY = previous.ref.y
        result.targetId = previous.ref.id
        result.targetRef = previous.ref
      }
    }
  }

  if (result.targetRef && (result.targetType === 'FLEE' || result.targetType === 'HUNTS_MEAT')) {
    locks.set(c.id, {
      ref: result.targetRef,
      kind: result.targetType,
      until: world.totalTime + (result.targetType === 'FLEE' ? 1.0 : 1.5),
    })
  } else {
    locks.delete(c.id)
  }

  // Food memory: a hungry creature that sees nothing heads for where food was
  // last seen instead of wandering at random. Expires after 10 seconds.
  const foodMemory = world.scratchpad.foodMemory ?? (world.scratchpad.foodMemory = new Map())
  if (result.targetType === 'HUNTS_PLANT' || result.targetType === 'HUNTS_SCAVENGE' || result.targetType === 'HUNTS_MEAT') {
    foodMemory.set(c.id, {
      x: result.targetX, y: result.targetY, kind: result.targetType,
      until: world.totalTime + 10,
    })
  } else if (result.targetType === null && c.hunger < 60) {
    const memory = foodMemory.get(c.id)
    if (memory && world.totalTime < memory.until) {
      const dx = memory.x - c.x
      const dy = memory.y - c.y
      if (dx * dx + dy * dy < 40 * 40) {
        foodMemory.delete(c.id) // arrived, nothing here any more
      } else if (c.movement !== 'HOPPER' && isPathBlockedByWater(world, c.x, c.y, memory.x, memory.y)) {
        // The food is across a lake: chasing it would drag the creature into
        // the water and back forever. Forget it instead.
        foodMemory.delete(c.id)
      } else {
        result.targetType = memory.kind
        result.targetX = memory.x
        result.targetY = memory.y
        result.targetId = null
      }
    } else if (memory) {
      foodMemory.delete(c.id)
    }
  }
}

/** Marks a creature as speaking when its current intent is notable. */
export function noteSpeech(c: Creature, world: WorldState): void {
  if (c.intent && c.intent !== 'Just wandering...' &&
      world.totalTime > (c.lastSpokenAt ?? 0) + SPEECH_COOLDOWN) {
    c.lastSpokenAt = world.totalTime
    c.speechUntil = world.totalTime + SPEECH_DURATION
  }
}
