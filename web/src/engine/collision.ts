import { random } from './random';
import type { WorldState, Creature, Plant } from '../types'
import { CARNIVORE_EAT_RANGE, HERBIVORE_EAT_RANGE, BASE_RENDER_SIZE } from '../constants'
import { audio } from './audioEngine'
import { hunts } from './ai/perception'
import { spawnPlant, killCreature, killPlant, nextPlantId } from './entityManager'
import { pushJournal } from './journal'
import { addCulture, CULTURE_KILL, CULTURE_MEAL, FORAGING_YIELD_BONUS, HUNTING_DAMAGE_BONUS, knows } from './culture'
import { WALL_DAMAGE_MULTIPLIER } from './settlements'
import { adjustRelation, RELATION_KILL } from './relations'

/**
 * collision.ts — food-chain collision detection.
 * Includes real-time combat damage exchange.
 */

// Pair orientation must not depend on random UUIDs: `a.id >= b.id` made the
// order of the two creatures in a pair depend on their UUIDs, and the order
// cascades (death handling, plant spawns, journal order) into different
// outcomes for the same seed. Array position is stable within a tick.
// Reused per call so the loop stays allocation-free.
const creatureOrder = new Map<Creature, number>()

export function runCollision(world: WorldState, _dt: number): void {
  const deletedCreatureIds = world.scratchpad.deletedCreatureIds;
  const deletedPlantIds    = world.scratchpad.deletedPlantIds;

  creatureOrder.clear()
  for (let i = 0; i < world.creatures.length; i++) creatureOrder.set(world.creatures[i], i)

  // We compute range per-creature now based on their dynamic size

  // Combat loop
  const nearbyCreatures: Creature[] = [];
  for (let i = 0; i < world.creatures.length; i++) {
    const a = world.creatures[i]
    if (deletedCreatureIds.has(a.id) || a.health <= 0) continue

    const aRadius = (BASE_RENDER_SIZE * a.currentScale * a.renderScale) / 2;
    const maxCombatSearchRadius = aRadius + 100 + CARNIVORE_EAT_RANGE; // Safe upper bound for any other creature's radius
    const aSheltered = world.scratchpad.shelteredIds?.has(a.id) ?? false

    world.scratchpad.spatialGrid.getNearbyCreatures(a.x, a.y, maxCombatSearchRadius, nearbyCreatures);

    for (let j = 0; j < nearbyCreatures.length; j++) {
      const b = nearbyCreatures[j]
      // Prevent self-collision and process each pair once, lowest index first.
      const aIndex = creatureOrder.get(a) ?? 0
      const bIndex = creatureOrder.get(b) ?? Number.MAX_SAFE_INTEGER
      if (aIndex >= bIndex) continue
      if (deletedCreatureIds.has(b.id) || b.health <= 0) continue

      // Kinship: clanmates who know who is family do not fight.
      if (a.clanId && a.clanId === b.clanId && (knows(a, 'KINSHIP') || knows(b, 'KINSHIP'))) continue

      // Z-Gate Hitbox: strictly enforce absolute height. Airborne creatures cannot attack or be attacked.
      if (a.z > 30 || b.z > 30) continue

      const dx = a.x - b.x
      const dy = a.y - b.y
      const distSq = dx * dx + dy * dy

      // Check hostility using the unified AI logic
      const aHuntsB = hunts(a, b);
      const bHuntsA = hunts(b, a);

      if (aHuntsB || bHuntsA) {
        // Combat reach scales with the attacker's physical size
        const aRadius = (BASE_RENDER_SIZE * a.currentScale * a.renderScale) / 2;
        const bRadius = (BASE_RENDER_SIZE * b.currentScale * b.renderScale) / 2;
        
        // Attack range is the attacker's body radius + base eat range
        let combatRange = 0;
        if (aHuntsB && bHuntsA) combatRange = Math.max(aRadius, bRadius) + CARNIVORE_EAT_RANGE;
        else if (aHuntsB) combatRange = aRadius + CARNIVORE_EAT_RANGE;
        else if (bHuntsA) combatRange = bRadius + CARNIVORE_EAT_RANGE;

        if (distSq < combatRange * combatRange) {
          // Combat happens!
          a.state = 'FIGHTING'
          b.state = 'FIGHTING'
          
          // Double damage during the momentum of a lunge
          const aBurst = a.lungeTimer > 0 ? 2 : 1;
          const bBurst = b.lungeTimer > 0 ? 2 : 1;

          // A finished wall of the defender's clan softens the blow; a hunter
          // who knows how to hunt hits harder.
          const bSheltered = world.scratchpad.shelteredIds?.has(b.id) ?? false;
          const aDmg = b.damage * bBurst * _dt * (aSheltered ? WALL_DAMAGE_MULTIPLIER : 1) * (knows(b, 'HUNTING') ? HUNTING_DAMAGE_BONUS : 1);
          const bDmg = a.damage * aBurst * _dt * (bSheltered ? WALL_DAMAGE_MULTIPLIER : 1) * (knows(a, 'HUNTING') ? HUNTING_DAMAGE_BONUS : 1);

          a.health -= aDmg;
          b.health -= bDmg;
          
          // aDmg is the damage b dealt to a - credit the dealer, matching calories.
          if (b.diet === 'CARNIVORE') world.analytics.currentSecondAccumulator.damageCarn += aDmg;
          else if (b.diet === 'OMNIVORE') world.analytics.currentSecondAccumulator.damageOmni += aDmg;
          else if (b.diet === 'HERBIVORE') world.analytics.currentSecondAccumulator.damageHerb += aDmg;

          if (a.diet === 'CARNIVORE') world.analytics.currentSecondAccumulator.damageCarn += bDmg;
          else if (a.diet === 'OMNIVORE') world.analytics.currentSecondAccumulator.damageOmni += bDmg;
          else if (a.diet === 'HERBIVORE') world.analytics.currentSecondAccumulator.damageHerb += bDmg;
          
          if (b.damage > 0) {
            if (a.hitTimer <= 0) {
              audio.playCreatureEvent('HURT', a.x, a.y, a.currentScale, a.diet);
            }
            a.hitTimer = 0.2;
          }
          if (a.damage > 0) {
            if (b.hitTimer <= 0) {
              audio.playCreatureEvent('HURT', b.x, b.y, b.currentScale, b.diet);
            }
            b.hitTimer = 0.2;
          }

          // Determine death
          // FYI: killCreature just flags the ID and defers actual array removal.
          // This prevents weird double-kill / double-meat bugs because the top of
          // the outer loop checks deletedCreatureIds.has(c.id).
          if (a.health <= 0) {
            killCreature(world, a.id)
            if (a.diet === 'CARNIVORE') world.analytics.currentSecondAccumulator.huntedCarn++;
            else if (a.diet === 'OMNIVORE') world.analytics.currentSecondAccumulator.huntedOmni++;
            else if (a.diet === 'HERBIVORE') world.analytics.currentSecondAccumulator.huntedHerb++;
            spawnPlant(world, {
              id: nextPlantId(),
              type: 'MEAT',
              x: a.x,
              y: a.y,
              growthStage: 1.0,
              wobblePhase: random() * Math.PI * 2
            })
            if (bHuntsA && b.health > 0) {
              b.hunger = Math.min(100, b.hunger + 60)
              b.state = 'EATING'
              b.eatingTimer = b.diet === 'CARNIVORE' ? 15.0 : 0.5
              b.kills += 1
              addCulture(world, b, CULTURE_KILL)
              if (a.clanId && b.clanId && a.clanId !== b.clanId) {
                adjustRelation(world, a.clanId, b.clanId, RELATION_KILL)
              }
              pushJournal(world, { type: 'KILL', textKey: 'kill', creatureIds: [b.id, a.id], data: { predator: b.name, prey: a.name } })
            } else {
              pushJournal(world, { type: 'PERISHED', textKey: 'perished', creatureIds: [a.id], data: { name: a.name } })
            }
          }
          if (b.health <= 0) {
            killCreature(world, b.id)
            if (b.diet === 'CARNIVORE') world.analytics.currentSecondAccumulator.huntedCarn++;
            else if (b.diet === 'OMNIVORE') world.analytics.currentSecondAccumulator.huntedOmni++;
            else if (b.diet === 'HERBIVORE') world.analytics.currentSecondAccumulator.huntedHerb++;
            spawnPlant(world, {
              id: nextPlantId(),
              type: 'MEAT',
              x: b.x,
              y: b.y,
              growthStage: 1.0,
              wobblePhase: random() * Math.PI * 2
            })
            if (aHuntsB && a.health > 0) {
              a.hunger = Math.min(100, a.hunger + 60)
              a.state = 'EATING'
              a.eatingTimer = a.diet === 'CARNIVORE' ? 15.0 : 0.5
              a.kills += 1
              addCulture(world, a, CULTURE_KILL)
              if (a.clanId && b.clanId && a.clanId !== b.clanId) {
                adjustRelation(world, a.clanId, b.clanId, RELATION_KILL)
              }
              pushJournal(world, { type: 'KILL', textKey: 'kill', creatureIds: [a.id, b.id], data: { predator: a.name, prey: b.name } })
            } else {
              pushJournal(world, { type: 'PERISHED', textKey: 'perished', creatureIds: [b.id], data: { name: b.name } })
            }
          }
          if (a.health <= 0) break;
        }
      }
    }
  }

  // Feeding loop (Plants & Meat)
  const nearbyPlants: Plant[] = [];
  for (const c of world.creatures) {
    if (deletedCreatureIds.has(c.id) || c.health <= 0 || c.z > 20) continue
    // A full creature must not destroy food it cannot use: the plant economy
    // is the ecosystem's carrying capacity and this wasted a third of all meals.
    if (c.hunger >= 95) continue

    const cRadius = (BASE_RENDER_SIZE * c.currentScale * c.renderScale) / 2;
    const maxSearchRadius = cRadius + Math.max(CARNIVORE_EAT_RANGE, HERBIVORE_EAT_RANGE);
    world.scratchpad.spatialGrid.getNearbyPlants(c.x, c.y, maxSearchRadius, nearbyPlants);

    for (const p of nearbyPlants) {
      if (deletedPlantIds.has(p.id)) continue
      
      const isMeat = p.type === 'MEAT';
      let canEat = false;
      if (isMeat) {
        if (c.diet === 'CARNIVORE' || (c.diet === 'OMNIVORE' && c.hunger < 20)) canEat = true;
      } else {
        if (c.diet === 'HERBIVORE' || c.diet === 'OMNIVORE' || (c.diet === 'CARNIVORE' && c.hunger < 20)) canEat = true;
      }

      if (!canEat) continue;

      const dx = c.x - p.x
      const dy = c.y - p.y
      const cRadius = (BASE_RENDER_SIZE * c.currentScale * c.renderScale) / 2;
      const eatRange = cRadius + (isMeat ? CARNIVORE_EAT_RANGE : HERBIVORE_EAT_RANGE);
      
      if (dx * dx + dy * dy < eatRange * eatRange) {
        killPlant(world, p.id)
        
        let plantEnergy = 15;
        if (isMeat) {
          if (c.diet === 'CARNIVORE') plantEnergy = 100; // Meat is perfect nutrition for carnivores
          else plantEnergy = 80;
        } else if (p.growthStage >= 1.0) {
          plantEnergy = 60;
        } else if (p.growthStage >= 0.5) {
          plantEnergy = 20;
        }
        
        if (c.diet === 'CARNIVORE' && !isMeat) {
          plantEnergy = Math.floor(plantEnergy * 0.25); // Desperate carnivore gets little energy from grass
        }
        // Foragers know which plants are food and get more out of each one.
        if (!isMeat && knows(c, 'FORAGING')) {
          plantEnergy = Math.floor(plantEnergy * FORAGING_YIELD_BONUS)
        }
        
        c.hunger = Math.min(100, c.hunger + plantEnergy)
        if (c.diet === 'CARNIVORE') world.analytics.currentSecondAccumulator.caloriesCarn += plantEnergy;
        else if (c.diet === 'OMNIVORE') world.analytics.currentSecondAccumulator.caloriesOmni += plantEnergy;
        else if (c.diet === 'HERBIVORE') world.analytics.currentSecondAccumulator.caloriesHerb += plantEnergy;
        c.state = 'EATING'
        c.eatingTimer = (c.diet === 'CARNIVORE' && isMeat) ? 15.0 : 0.5
        c.foodEaten += 1
        addCulture(world, c, CULTURE_MEAL)
        
        // Stop checking other food once we've eaten one this frame
        break;
      }
    }
  }

  // Natural deaths (starvation, old age, drowning) are resolved by the
  // simulation orchestrator (simulate.ts), which owns the carrion drop and
  // cause attribution. Combat deaths above are already flagged for deletion.

  // No return, sets are mutated in-place
}
