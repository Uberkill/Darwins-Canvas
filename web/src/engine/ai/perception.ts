import type { Creature, WorldState, Plant } from '../../types'
import { ALARM_RADIUS, CARNIVORE_HUNT_HUNGER } from '../../constants'
import { getTerrainAt, isPathBlockedByWater, isHiddenInThicket } from '../terrainQuery'

/**
 * perception.ts - what a creature can see, in priority order.
 *
 * Pure scanning: it never mutates mood, intent or behaviour (creatureState.ts
 * owns those). The only side effects are an alarm call and panic bookkeeping.
 */
export interface PerceptionResult {
  targetType: 'FLEE' | 'HUNTS_PLANT' | 'HUNTS_MEAT' | 'HUNTS_SCAVENGE' | 'LURE' | 'CARE' | null;
  targetX: number;
  targetY: number;
  targetId: string | null;
  /** Internal: the creature behind a FLEE/HUNTS_MEAT target (for target locking). */
  targetRef: Creature | null;
}

// Zero-allocation shared buffers for O(N) spatial queries
const nearbyCreatures: Creature[] = [];
const nearbyPlants: Plant[] = [];
const sharedResult: PerceptionResult = {
  targetType: null,
  targetX: 0,
  targetY: 0,
  targetId: null,
  targetRef: null,
};

function sizeValue(s: string) {
  return s === 'SMALL' ? 1 : s === 'MEDIUM' ? 2 : 3;
}

/**
 * Whether a target position is worth walking to.
 *
 * Non-hoppers drown in water, so a target standing in a lake is a trap: the
 * hunter wades in, the water escape turns it around, it steps out, re-acquires
 * the target and wades back in - burning stamina on the shoreline forever.
 * Hoppers cross water freely. Unknown terrain (legacy saves) stays reachable.
 */
function canReach(c: Creature, world: WorldState, x: number, y: number): boolean {
  if (c.movement === 'HOPPER') return true
  const terrain = getTerrainAt(world, x, y)
  if (terrain === null) return true
  if (terrain === 0) return false
  // The target may be on the far shore: walking straight at it crosses water.
  return !isPathBlockedByWater(world, c.x, c.y, x, y)
}

export function hunts(hunter: Creature, prey: Creature): boolean {
  const hSize = sizeValue(hunter.size);
  const pSize = sizeValue(prey.size);

  if (hunter.diet === 'CARNIVORE') {
    // Carnivores hunt Herbivores/Omnivores if they are large enough to hurt them
    if (prey.diet === 'HERBIVORE' || prey.diet === 'OMNIVORE') {
      return hSize >= pSize; 
    }
    
    // Carnivores cannibalize if starving, but only if strictly larger than prey's size.
    if (prey.diet === 'CARNIVORE') {
       return hunter.hunger < 20 && hSize > pSize;
    }
  } else if (hunter.diet === 'OMNIVORE') {
    // Omnivores hunt only as a desperate last resort
    if (hunter.hunger < 20) {
       if (prey.diet === 'HERBIVORE') return hSize >= pSize;
       if (prey.diet === 'CARNIVORE' || prey.diet === 'OMNIVORE') return hSize > pSize;
    }
  }
  return false;
}

/** Fills and returns the shared perception result for this creature. */
export function perceive(c: Creature, world: WorldState, _timeOfDay: number): PerceptionResult {
  let closestDistSq = Infinity
  let closestTargetX = 0
  let closestTargetY = 0
  let closestTargetId: string | null = null
  let targetType: PerceptionResult['targetType'] = null
  let targetRef: Creature | null = null

  // 0. The Hand of God (Lure overrides all if very close)
  if (world.activeLure) {
    const lx = world.activeLure.x - c.x
    const ly = world.activeLure.y - c.y
    const ldSq = lx * lx + ly * ly
    if (ldSq < c.sightRadius * c.sightRadius * 2.25 &&
        canReach(c, world, world.activeLure.x, world.activeLure.y)) {
      closestDistSq = ldSq
      closestTargetX = world.activeLure.x
      closestTargetY = world.activeLure.y
      closestTargetId = 'LURE'
      targetType = 'LURE'
    }
  }

  const safeBravery = Number.isNaN(c.bravery) ? 0.5 : Math.max(0, Math.min(1, c.bravery));
  const braveryModifier = Math.max(0.4, 1.0 - safeBravery);
  const effectiveFleeRadius = c.sightRadius * braveryModifier;
  const fleeRadiusSq = effectiveFleeRadius * effectiveFleeRadius;
  const sightSq = c.sightRadius * c.sightRadius;

  world.scratchpad.spatialGrid.getNearbyCreatures(c.x, c.y, c.sightRadius, nearbyCreatures);

  // 1. Check Predators (Fear) - Survival is the highest priority
  // This must override LURE, even if the predator is further away than the lure.
  for (let j = 0; j < nearbyCreatures.length; j++) {
    const other = nearbyCreatures[j]
    if (c.id === other.id || world.scratchpad.deletedCreatureIds.has(other.id)) continue

    if (hunts(other, c)) {
      const dx = other.x - c.x
      const dy = other.y - c.y
      const dSq = dx * dx + dy * dy
      if (dSq < fleeRadiusSq) {
        if (targetType !== 'FLEE') {
          closestDistSq = dSq
          closestTargetX = other.x
          closestTargetY = other.y
          closestTargetId = other.id
          targetType = 'FLEE'
          targetRef = other
        } else if (dSq < closestDistSq) {
          closestDistSq = dSq
          closestTargetX = other.x
          closestTargetY = other.y
          closestTargetId = other.id
          targetRef = other
        }
      }
    }
  }

  // Alarm call: a creature that sees a predator warns its herd. Idempotent
  // (panic is a max, not a sum), so it can't cascade out of control.
  if (targetType === 'FLEE' && world.totalTime > (c.lastAlarmAt ?? 0) + 2) {
    c.lastAlarmAt = world.totalTime
    for (const other of nearbyCreatures) {
      if (other.id === c.id || other.diet !== c.diet) continue
      const dx = other.x - c.x
      const dy = other.y - c.y
      if (dx * dx + dy * dy <= ALARM_RADIUS * ALARM_RADIUS) {
        other.panicTimer = Math.max(other.panicTimer, 1.5)
      }
    }
  }

  const isPanicking = c.panicTimer > 0;

  // 2. Check Hunting Meat (Aggression, only if not scared/lured)
  // Carnivores rest once well fed (>85 hunger); this branch used to be nested
  // inside a `hunger < 80` guard, making the satiation check unreachable.
  if (targetType !== 'LURE' && targetType !== 'FLEE' && !isPanicking && c.hunger < CARNIVORE_HUNT_HUNGER) {
    let bestScore = Infinity;
    for (let j = 0; j < nearbyCreatures.length; j++) {
      const other = nearbyCreatures[j]
      if (c.id === other.id || world.scratchpad.deletedCreatureIds.has(other.id)) continue

      if (hunts(c, other)) {
        // Thicket cover: prey in a bush is invisible to a hunter outside one.
        if (isHiddenInThicket(world, other.x, other.y, c.x, c.y)) continue
        const dx = other.x - c.x
        const dy = other.y - c.y
        const dSq = dx * dx + dy * dy
        if (dSq < sightSq && canReach(c, world, other.x, other.y)) {
          let score = dSq;
          if (c.diet === 'CARNIVORE') {
            const healthRatio = Math.max(0.1, other.health / other.maxHealth);
            score = Math.sqrt(dSq) * healthRatio;
          }

          if (targetType !== 'HUNTS_MEAT') {
            bestScore = score
            closestDistSq = dSq
            closestTargetX = other.x
            closestTargetY = other.y
            closestTargetId = other.id
            targetType = 'HUNTS_MEAT'
            targetRef = other
          } else if (score < bestScore) {
            bestScore = score
            closestDistSq = dSq
            closestTargetX = other.x
            closestTargetY = other.y
            closestTargetId = other.id
            targetRef = other
          }
        }
      }
    }
  }

  // Pre-fetch plants only if needed to save time
  const isHungryCarnivore = c.diet === 'CARNIVORE' && c.hunger < 90;
  const isStarvingOmnivore = c.diet === 'OMNIVORE' && c.hunger < 20;
  const canEatPlants = c.diet === 'HERBIVORE' || c.diet === 'OMNIVORE' || (c.diet === 'CARNIVORE' && c.hunger < 20);

  if (targetType !== 'LURE' && targetType !== 'FLEE' && !isPanicking && (isHungryCarnivore || isStarvingOmnivore || canEatPlants)) {
    world.scratchpad.spatialGrid.getNearbyPlants(c.x, c.y, c.sightRadius, nearbyPlants);
  }

  // 3. Check Scavenging (Dropped Meat)
  if (targetType !== 'LURE' && targetType !== 'FLEE' && !isPanicking &&
      (isHungryCarnivore || isStarvingOmnivore)) {
    for (let k = 0; k < nearbyPlants.length; k++) {
      const p = nearbyPlants[k];
      if (world.scratchpad.deletedPlantIds.has(p.id) || p.type !== 'MEAT') continue;
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < sightSq && dSq < closestDistSq && canReach(c, world, p.x, p.y)) {
        closestDistSq = dSq;
        closestTargetX = p.x;
        closestTargetY = p.y;
        closestTargetId = p.id;
        targetType = 'HUNTS_SCAVENGE';
      }
    }
  }

  // 4. Check Foraging Plants
  if (targetType !== 'LURE' && targetType !== 'FLEE' && targetType !== 'HUNTS_MEAT' && targetType !== 'HUNTS_SCAVENGE' && !isPanicking && canEatPlants) {
    for (let k = 0; k < nearbyPlants.length; k++) {
      const plant = nearbyPlants[k]
      if (world.scratchpad.deletedPlantIds.has(plant.id) || plant.type === 'MEAT') continue;
      const dx = plant.x - c.x
      const dy = plant.y - c.y
      const dSq = dx * dx + dy * dy
      if (dSq < sightSq && dSq < closestDistSq && canReach(c, world, plant.x, plant.y)) {
        closestDistSq = dSq
        closestTargetX = plant.x
        closestTargetY = plant.y
        closestTargetId = plant.id
        targetType = 'HUNTS_PLANT'
      }
    }
  }

  sharedResult.targetType = targetType;
  sharedResult.targetX = closestTargetX;
  sharedResult.targetY = closestTargetY;
  sharedResult.targetId = closestTargetId;
  sharedResult.targetRef = targetRef;
  return sharedResult;
}
