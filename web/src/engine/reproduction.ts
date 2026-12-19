import { random } from './random';
import type { Creature, WorldState } from '../types'
import {
  REPRO_SPAWN_OFFSET, STARTING_HUNGER,
  getGlobalPopulationCap, getCarnivorePopulationCap, getHerbivorePopulationCap, getOmnivorePopulationCap,
  HERBIVORE_REPRO_THRESHOLD, HERBIVORE_REPRO_COOLDOWN, HERBIVORE_REPRO_CHANCE,
  CARNIVORE_REPRO_THRESHOLD, CARNIVORE_REPRO_COOLDOWN, CARNIVORE_REPRO_CHANCE,
  OMNIVORE_REPRO_THRESHOLD, OMNIVORE_REPRO_COOLDOWN, OMNIVORE_REPRO_CHANCE,
  COURTSHIP_RADIUS, COURTSHIP_DURATION, BOND_REUNION_RADIUS, CARE_DURATION,
} from '../constants'
import { pushJournal } from './journal'
import { sharesRecentAncestor } from './lineage'
import { addCulture, CULTURE_BIRTH, inheritedKnowledge } from './culture'
import { moveBabyToNest } from './settlements'
import { adjustRelation, ALLY_AT, areAtWar, getRelation, RELATION_MATING } from './relations'
import { CLAN_CAP, createClan } from './clans'

/**
 * reproduction.ts - ecosystem longevity.
 *
 * Two paths: creatures that meet an eligible partner perform a short
 * courtship dance and produce a baby with blended stats; creatures without a
 * partner still bud asexually, so the ecosystem never depends on finding a
 * mate.
 */
const ADULT_AGE = 30
const MATING_HUNGER_COST = 30

// Zero-allocation buffer for mate searches.
const nearbyMates: Creature[] = []

export function checkReproduction(
  world: WorldState,
  dt: number,
  excludeIds: Set<string> = new Set(),
): Creature[] {
  if (world.creatures.length >= getGlobalPopulationCap(world.worldWidth, world.worldHeight)) return []

  const babies: Creature[] = []
  
  let currentCarnivores = 0
  let currentHerbivores = 0
  let currentOmnivores = 0
  for (const c of world.creatures) {
    if (c.diet === 'CARNIVORE') currentCarnivores++
    else if (c.diet === 'HERBIVORE') currentHerbivores++
    else if (c.diet === 'OMNIVORE') currentOmnivores++
  }

  for (const creature of world.creatures) {
    // A creature that died this tick must not court, bud or give birth:
    // natural deaths are only resolved at the end of the frame.
    if (excludeIds.has(creature.id) || creature.health <= 0) continue

    const isCarnivore = creature.diet === 'CARNIVORE'
    const isHerbivore = creature.diet === 'HERBIVORE'
    const isOmnivore = creature.diet === 'OMNIVORE'

    let threshold = HERBIVORE_REPRO_THRESHOLD
    let cooldown = HERBIVORE_REPRO_COOLDOWN
    let reproChance = HERBIVORE_REPRO_CHANCE

    if (isCarnivore) {
      threshold = CARNIVORE_REPRO_THRESHOLD
      cooldown = CARNIVORE_REPRO_COOLDOWN
      reproChance = CARNIVORE_REPRO_CHANCE
    } else if (isOmnivore) {
      threshold = OMNIVORE_REPRO_THRESHOLD
      cooldown = OMNIVORE_REPRO_COOLDOWN
      reproChance = OMNIVORE_REPRO_CHANCE
    }

    // ── Courtship in progress: dance first, then give birth ──
    if ((creature.courtshipTimer ?? 0) > 0) {
      const mate = creature.mateId
        ? world.creatures.find((other) => other.id === creature.mateId && other.health > 0)
        : undefined

      if (!mate) {
        creature.courtshipTimer = 0
        creature.mateId = null
        continue
      }

      const remaining = (creature.courtshipTimer ?? 0) - dt
      creature.courtshipTimer = remaining
      if (remaining <= 0) {
        // The first partner to finish completes the birth and immediately
        // clears the pair, so a couple can never have twins.
        if (world.creatures.length + babies.length < getGlobalPopulationCap(world.worldWidth, world.worldHeight)) {
          const baby = spawnBaby(creature, world.worldWidth, world.worldHeight, cooldown, mate)
          moveBabyToNest(world, creature, baby)
          babies.push(baby)
          addCulture(world, creature, CULTURE_BIRTH)
          if (creature.clanId && mate.clanId && creature.clanId !== mate.clanId) {
            const allied = getRelation(world, creature.clanId, mate.clanId) >= ALLY_AT
            adjustRelation(world, creature.clanId, mate.clanId, RELATION_MATING)
            // The alliance case from the civilization roadmap: a child of two
            // allied clans founds a clan of its own instead of inheriting one.
            if (allied && (world.clans?.length ?? 0) < CLAN_CAP) {
              baby.clanId = createClan(world).id
            }
          }

          pushJournal(world, {
            type: 'BORN', textKey: 'matedBirth', creatureIds: [baby.id],
            data: { name: baby.name, parents: `${creature.name} & ${mate.name}` },
          })
          addHeartEffect(world, (creature.x + mate.x) / 2, (creature.y + mate.y) / 2)

          creature.reproductionCooldown = cooldown
          mate.reproductionCooldown = cooldown
          creature.hunger = Math.max(0, creature.hunger - MATING_HUNGER_COST)
          mate.hunger = Math.max(0, mate.hunger - MATING_HUNGER_COST)
          creature.health = Math.max(1, creature.health - 5)
          mate.health = Math.max(1, mate.health - 5)

          // The pair stays bonded and both parents watch over the newborn.
          creature.bondId = mate.id
          mate.bondId = creature.id
          creature.careTimer = CARE_DURATION
          creature.careTargetId = baby.id
          mate.careTimer = CARE_DURATION
          mate.careTargetId = baby.id
        }
        creature.courtshipTimer = 0
        creature.mateId = null
        mate.courtshipTimer = 0
        mate.mateId = null
      }
      continue
    }

    if (creature.reproductionCooldown > 0) {
      creature.reproductionCooldown -= dt
      continue
    }

    if (creature.hunger < threshold) continue

    // Predator-prey feedback: a carnivore does not court or bud when prey is
    // scarce relative to its own kind - without this the pack breeds past its
    // food supply and eats the ecosystem bare (the closed-ecosystem probe).
    if (isCarnivore && currentHerbivores + currentOmnivores < currentCarnivores * 2) continue

    // Global cap check
    if (world.creatures.length + babies.length >= getGlobalPopulationCap(world.worldWidth, world.worldHeight)) break
    
    // Diet cap check
    if (isCarnivore && currentCarnivores >= getCarnivorePopulationCap(world.worldWidth, world.worldHeight)) continue
    if (isHerbivore && currentHerbivores >= getHerbivorePopulationCap(world.worldWidth, world.worldHeight)) continue
    if (isOmnivore && currentOmnivores >= getOmnivorePopulationCap(world.worldWidth, world.worldHeight)) continue

    // Adult check (Wait 30s)
    if (creature.age < ADULT_AGE) continue

    // ── Prefer a mate; the dance is the interesting path ──
    const mate = findMate(world, creature, threshold)
    if (mate) {
      creature.mateId = mate.id
      creature.courtshipTimer = COURTSHIP_DURATION
      mate.mateId = creature.id
      mate.courtshipTimer = COURTSHIP_DURATION
      continue
    }

    // ── Budding fallback: no partner nearby ──
    // Probabilistic trigger
    if (random() > reproChance * dt) continue

    const baby = spawnBaby(creature, world.worldWidth, world.worldHeight, cooldown)
    moveBabyToNest(world, creature, baby)
    babies.push(baby)
    addCulture(world, creature, CULTURE_BIRTH)
    if (isCarnivore) currentCarnivores++
    else if (isHerbivore) currentHerbivores++
    else if (isOmnivore) currentOmnivores++

    creature.reproductionCooldown = cooldown
    creature.careTimer = CARE_DURATION
    creature.careTargetId = baby.id
  }

  return babies
}

function canCourt(world: WorldState, suitor: Creature, other: Creature, threshold: number): boolean {
  if (other.id === suitor.id) return false
  if (other.diet !== suitor.diet) return false
  if (other.health <= 0 || world.scratchpad.deletedCreatureIds.has(other.id)) return false
  if ((other.courtshipTimer ?? 0) > 0 || other.mateId) return false
  if (other.reproductionCooldown > 0) return false
  if (other.age < ADULT_AGE) return false
  if (other.hunger < threshold) return false
  // War closes borders: no courtship across enemy clans.
  if (areAtWar(world, suitor.clanId, other.clanId)) return false
  // Close kin make poor mates.
  if (sharesRecentAncestor(world.lineage, suitor.id, other.id, 2)) return false
  return true
}

function findMate(world: WorldState, suitor: Creature, threshold: number): Creature | null {
  // A bonded partner comes first, and can be reunited with from further away.
  if (suitor.bondId) {
    const bond = world.creatures.find((other) => other.id === suitor.bondId)
    if (bond) {
      const dx = bond.x - suitor.x
      const dy = bond.y - suitor.y
      if (dx * dx + dy * dy <= BOND_REUNION_RADIUS * BOND_REUNION_RADIUS &&
          canCourt(world, suitor, bond, threshold)) {
        return bond
      }
    }
  }

  world.scratchpad.spatialGrid.getNearbyCreatures(suitor.x, suitor.y, COURTSHIP_RADIUS, nearbyMates)

  let best: Creature | null = null
  let bestDistSq = Infinity

  for (const other of nearbyMates) {
    if (!canCourt(world, suitor, other, threshold)) continue

    const dx = other.x - suitor.x
    const dy = other.y - suitor.y
    const distSq = dx * dx + dy * dy
    if (distSq < bestDistSq) {
      bestDistSq = distSq
      best = other
    }
  }

  return best
}

function addHeartEffect(world: WorldState, x: number, y: number): void {
  if (!world.visualEffects) world.visualEffects = []
  world.visualEffects.push({
    id: crypto.randomUUID(),
    type: 'HEART',
    x, y,
    timer: 1.2,
    maxTimer: 1.2,
    seed: random(),
  })
}

import { generateTintedImage } from '../renderer/imageCache'
import { calculateCreatureStats } from './creatureFactory'

export function spawnBaby(
  parent: Creature,
  worldWidth: number,
  worldHeight: number,
  cooldown: number,
  secondParent?: Creature,
): Creature {
  const rawX  = parent.x + parent.direction.vx * REPRO_SPAWN_OFFSET
  const rawY  = parent.y + parent.direction.vy * REPRO_SPAWN_OFFSET
  
  const babyX = Math.max(10, Math.min(worldWidth - 10, rawX))
  const babyY = Math.max(10, Math.min(worldHeight - 10, rawY))

  // Get the biological baseline for this species
  const baseline = calculateCreatureStats(parent.size, parent.movement, parent.diet, parent.decals)
  const maxCap = 3.0 // Mutations cannot exceed 3x the baseline

  // Note for future devs: mutate() blindly multiplies stats, but it's mathematically safe
  // because the lines below it strictly clamp everything with Math.max/Math.min.
  // It literally can't spit out NaNs or Infinite stats into the baby.
  const mutate = (base: number, maxPct: number) => base * (1 + (random() * maxPct * 2 - maxPct))

  // With two parents, inherit the average of their stats before mutating.
  const inherited = secondParent
    ? {
        speed: (parent.baseStats.speed + secondParent.baseStats.speed) / 2,
        sightRadius: (parent.baseStats.sightRadius + secondParent.baseStats.sightRadius) / 2,
        maxHealth: (parent.baseStats.maxHealth + secondParent.baseStats.maxHealth) / 2,
        renderScale: (parent.baseStats.renderScale + secondParent.baseStats.renderScale) / 2,
        damage: (parent.baseStats.damage + secondParent.baseStats.damage) / 2,
      }
    : parent.baseStats

  const speed = Math.min(baseline.speed * maxCap, Math.max(10, mutate(inherited.speed, 0.05)))
  const sightRadius = Math.min(baseline.sight * maxCap, Math.max(50, mutate(inherited.sightRadius, 0.05)))
  const maxHealth = Math.min(baseline.maxHealth * maxCap, Math.max(10, mutate(inherited.maxHealth, 0.05)))
  const renderScale = Math.min(baseline.renderScale * maxCap, Math.max(0.2, mutate(inherited.renderScale, 0.02)))
  const damage = Math.min(baseline.damage * maxCap, Math.max(1, mutate(inherited.damage, 0.05)))

  const baseHue = secondParent ? (parent.hueShift + secondParent.hueShift) / 2 : parent.hueShift
  const hueShift = Math.floor((baseHue + (random() * 30 - 15)) + 360) % 360
  const baseBravery = secondParent ? (parent.bravery + secondParent.bravery) / 2 : parent.bravery
  const bravery = Math.min(1, Math.max(0, baseBravery + (random() * 0.2 - 0.1)))

  // Culture is inherited: a newborn starts with what its parents knew.
  const knowledge = inheritedKnowledge(parent, secondParent)

  // Metabolic Cost Formula
  const speedFactor = speed / inherited.speed
  const sightFactor = sightRadius / inherited.sightRadius
  const healthFactor = maxHealth / inherited.maxHealth
  const scaleFactor = renderScale / inherited.renderScale
  const damageFactor = damage / inherited.damage
  const hungerDrainRate = parent.baseDrainRate * (speedFactor * 0.3 + sightFactor * 0.2 + scaleFactor * 0.2 + healthFactor * 0.15 + damageFactor * 0.15)

  const id = crypto.randomUUID()
  
  if (parent.bakedSprites) {
    generateTintedImage(`${id}_IDLE`, parent.bakedSprites.IDLE, hueShift);
    generateTintedImage(`${id}_SLEEPING`, parent.bakedSprites.SLEEPING, hueShift);
    generateTintedImage(`${id}_EATING`, parent.bakedSprites.EATING, hueShift);
    generateTintedImage(`${id}_FIGHTING`, parent.bakedSprites.FIGHTING, hueShift);
  } else {
    generateTintedImage(id, parent.drawingData, hueShift);
  }

  // Parent pays biological cost for reproducing. Mated births already charge
  // BOTH parents in the courtship branch, so only budding pays here.
  if (!secondParent) {
    parent.hunger = Math.max(0, parent.hunger - 40)
    parent.health = Math.max(1, parent.health - 10)
  }

  return {
    ...parent,
    id,
    parentId: parent.id,
    x: babyX,
    y: babyY,
    z: 0,
    baseStats: { speed, sightRadius, maxHealth, renderScale, damage },
    baseDrainRate: hungerDrainRate,
    speed,
    sightRadius,
    maxHealth,
    maxStamina: 100, // Stamina is hardcoded globally
    renderScale,
    damage,
    hueShift,
    hungerDrainRate,
    health: maxHealth,
    hunger: STARTING_HUNGER,
    stamina: 100, // Stamina is hardcoded globally
    lungeTimer: 0,
    lungeCooldownTimer: 0,
    age: 0,
    maxAge: (parent.diet === 'CARNIVORE' ? 420 : 300) * (0.8 + random() * 0.4),
    generation: parent.generation + 1,
    currentScale: 0.5,
    panicTimer: 0,
    state: 'IDLE',
    behavior: 'WANDERING',
    mood: 'HAPPY',
    intent: 'Just born!',
    kills: 0,
    foodEaten: 0,
    level: 1,
    bravery: bravery,
    targetId: null,
    direction: { vx: -parent.direction.vx, vy: -parent.direction.vy },
    hopPhase: random() * Math.PI * 2,
    hopPauseTimer: 0,
    pacerMoveTimer: 0,
    pacerPauseTimer: 0,
    pacerPaused: false,
    reproductionCooldown: cooldown,
    // A newborn must not inherit the parent's food coma, damage flash,
    // courtship, grief or speech state.
    eatingTimer: 0,
    hitTimer: 0,
    mateId: null,
    courtshipTimer: 0,
    griefTimer: 0,
    bondId: null,
    careTimer: 0,
    careTargetId: null,
    mode: 'WANDER',
    modeSince: 0,
    lastSpokenAt: 0,
    speechUntil: 0,
    lastAlarmAt: 0,
    knowledge: knowledge.length > 0 ? knowledge : undefined,
  }
}
