import type { Creature, WorldState, Plant } from '../../types'
import { ALARM_RADIUS, SPEECH_COOLDOWN, SPEECH_DURATION } from '../../constants'

export interface PerceptionResult {
  targetType: 'FLEE' | 'HUNTS_PLANT' | 'HUNTS_MEAT' | 'HUNTS_SCAVENGE' | 'LURE' | 'CARE' | null;
  targetX: number;
  targetY: number;
  targetId: string | null;
}

// Zero-allocation shared buffers for O(N) spatial queries
const nearbyCreatures: Creature[] = [];
const nearbyPlants: Plant[] = [];
const sharedResult: PerceptionResult = {
  targetType: null,
  targetX: 0,
  targetY: 0,
  targetId: null
};

function sizeValue(s: string) {
  return s === 'SMALL' ? 1 : s === 'MEDIUM' ? 2 : 3;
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

export function evaluateThoughts(c: Creature, world: WorldState, _timeOfDay: number): PerceptionResult {
  let closestDistSq = Infinity
  let closestTargetX = 0
  let closestTargetY = 0
  let closestTargetId: string | null = null
  let targetType: 'FLEE' | 'HUNTS_PLANT' | 'HUNTS_MEAT' | 'HUNTS_SCAVENGE' | 'LURE' | 'CARE' | null = null
  // Creature target of the current FLEE/HUNTS_MEAT decision, for target locking.
  let targetRef: Creature | null = null

  // 0. The Hand of God (Lure overrides all if very close)
  if (world.activeLure) {
    const lx = world.activeLure.x - c.x
    const ly = world.activeLure.y - c.y
    const ldSq = lx * lx + ly * ly
    if (ldSq < c.sightRadius * c.sightRadius * 2.25) {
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
  if (targetType !== 'LURE' && targetType !== 'FLEE' && !isPanicking && c.hunger < 85) {
    let bestScore = Infinity;
    for (let j = 0; j < nearbyCreatures.length; j++) {
      const other = nearbyCreatures[j]
      if (c.id === other.id || world.scratchpad.deletedCreatureIds.has(other.id)) continue

      if (hunts(c, other)) {
        const dx = other.x - c.x
        const dy = other.y - c.y
        const dSq = dx * dx + dy * dy
        if (dSq < sightSq) {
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
      if (dSq < sightSq && dSq < closestDistSq) {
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
      if (dSq < sightSq && dSq < closestDistSq) {
        closestDistSq = dSq
        closestTargetX = plant.x
        closestTargetY = plant.y
        closestTargetId = plant.id
        targetType = 'HUNTS_PLANT'
      }
    }
  }

  // Target commitment (hysteresis): keep chasing the same creature for a short
  // window instead of re-deciding every tick. A panic always overrides.
  const locks = world.scratchpad.targetLock ?? (world.scratchpad.targetLock = new Map())
  const previous = locks.get(c.id)
  if (previous && world.totalTime < previous.until && previous.ref.health > 0 &&
      !world.scratchpad.deletedCreatureIds.has(previous.ref.id)) {
    const dx = previous.ref.x - c.x
    const dy = previous.ref.y - c.y
    if (dx * dx + dy * dy < sightSq) {
      const keepFlee = previous.kind === 'FLEE' && targetType !== 'FLEE'
      const keepHunt = previous.kind === 'HUNTS_MEAT' && !isPanicking && c.hunger < 85 &&
        targetType !== 'FLEE'
      if (keepFlee || keepHunt) {
        targetType = previous.kind
        closestTargetX = previous.ref.x
        closestTargetY = previous.ref.y
        closestTargetId = previous.ref.id
        targetRef = previous.ref
      }
    }
  }

  if (targetRef && (targetType === 'FLEE' || targetType === 'HUNTS_MEAT')) {
    locks.set(c.id, {
      ref: targetRef,
      kind: targetType,
      until: world.totalTime + (targetType === 'FLEE' ? 1.0 : 1.5),
    })
  } else {
    locks.delete(c.id)
  }

  // Food memory: a hungry creature that sees nothing heads for where food was
  // last seen instead of wandering at random. Expires after 10 seconds.
  const foodMemory = world.scratchpad.foodMemory ?? (world.scratchpad.foodMemory = new Map())
  if (targetType === 'HUNTS_PLANT' || targetType === 'HUNTS_SCAVENGE' || targetType === 'HUNTS_MEAT') {
    foodMemory.set(c.id, {
      x: closestTargetX, y: closestTargetY, kind: targetType,
      until: world.totalTime + 10,
    })
  } else if (targetType === null && c.hunger < 60) {
    const memory = foodMemory.get(c.id)
    if (memory && world.totalTime < memory.until) {
      const dx = memory.x - c.x
      const dy = memory.y - c.y
      if (dx * dx + dy * dy < 40 * 40) {
        foodMemory.delete(c.id) // arrived, nothing here any more
      } else {
        targetType = memory.kind
        closestTargetX = memory.x
        closestTargetY = memory.y
        closestTargetId = null
      }
    } else if (memory) {
      foodMemory.delete(c.id)
    }
  }

  // Parental care: idle parents drift toward their newborn.
  if (targetType === null && (c.careTimer ?? 0) > 0 && c.careTargetId) {
    const baby = world.creatures.find((other) => other.id === c.careTargetId && other.health > 0)
    if (baby) {
      const dx = baby.x - c.x
      const dy = baby.y - c.y
      if (dx * dx + dy * dy < 400 * 400) {
        targetType = 'CARE'
        closestTargetX = baby.x
        closestTargetY = baby.y
        closestTargetId = baby.id
      }
    }
  }

  // Mutate mood and intent based on findings
  if (targetType === 'CARE') {
    c.mood = 'HAPPY';
    c.intent = 'Watching over my baby...';
    c.behavior = 'CARING';
  } else if (targetType === 'FLEE') {
    c.mood = 'SCARED';
    c.intent = 'Panicking! Running for my life!';
    c.behavior = 'FLEEING';
  } else if (targetType === 'HUNTS_MEAT') {
    c.mood = 'ANGRY';
    c.intent = 'Hunting prey!';
    c.behavior = 'FORAGING';
  } else if (targetType === 'HUNTS_SCAVENGE') {
    c.mood = 'HUNGRY';
    c.intent = 'Found some delicious meat...';
    c.behavior = 'FORAGING';
  } else if (targetType === 'HUNTS_PLANT') {
    c.mood = 'HUNGRY';
    c.intent = 'Looking for a snack...';
    c.behavior = 'FORAGING';
  } else if (targetType === 'LURE') {
    c.mood = 'HAPPY';
    c.intent = 'Ooh, what is that?';
    c.behavior = 'FORAGING'; // Lure acts like foraging
  } else {
    // Sleep is owned by LifeSystem (hunger, health and night in one place);
    // Thoughts only describes the idle state.
    c.mood = 'HAPPY';
    c.intent = 'Just wandering...';
    c.behavior = 'WANDERING';
  }

  // Emotional colour on top of the base mood.
  if (c.eatingTimer > 0 && targetType !== 'FLEE') {
    c.mood = 'JOY';
  }
  if ((c.griefTimer ?? 0) > 0) {
    c.mood = 'GRIEF';
    if (targetType === null) c.intent = 'I miss my partner...';
  }

  // Speech: notable intent speaks occasionally; the HUD renders a few bubbles.
  if (c.intent && c.intent !== 'Just wandering...' &&
      world.totalTime > (c.lastSpokenAt ?? 0) + SPEECH_COOLDOWN) {
    c.lastSpokenAt = world.totalTime;
    c.speechUntil = world.totalTime + SPEECH_DURATION;
  }

  sharedResult.targetType = targetType;
  sharedResult.targetX = closestTargetX;
  sharedResult.targetY = closestTargetY;
  sharedResult.targetId = closestTargetId;
  return sharedResult;
}
