import type { DietType, WorldState } from '../../types';
import { getGlobalPopulationCap } from '../../constants';

/** Seconds between extinction checks. */
export const IMMIGRATION_INTERVAL = 60;
/** A rescued diet cannot be rescued again this soon - waves must settle. */
export const IMMIGRATION_COOLDOWN = 120;

export class ImmigrationSystem {
  /**
   * Re-seeds extinct populations by queuing migrants to be dropped from the sky.
   * Migrants are processed asynchronously by the outer game loop so it can query
   * the local database for saved creatures without stalling the physics engine.
   *
   * Guards:
   *   - Herbivores only arrive when carnivore count ≤ 3 (safe enough to survive & reproduce)
   *   - Carnivores only arrive when herbivore prey count ≥ 3 (enough food to sustain them)
   *   - Omnivores arrive when carnivore count ≤ 5 (tougher, can eat plants as fallback)
   */
  static update(world: WorldState, dt: number): void {
    if (!world.scratchpad.immigrationTimer) {
      world.scratchpad.immigrationTimer = 0;
    }
    if (!world.scratchpad.pendingImmigrations) {
      world.scratchpad.pendingImmigrations = [];
    }
    const cooldowns = world.scratchpad.immigrationCooldowns ??
      (world.scratchpad.immigrationCooldowns = new Map());
    for (const [diet, seconds] of cooldowns) {
      const left = seconds - dt;
      if (left <= 0) cooldowns.delete(diet);
      else cooldowns.set(diet, left);
    }

    // Expeditions turn the anti-extinction safety net off so extinction is a
    // real loss condition.
    if (world.scratchpad.immigrationDisabled) return;
    
    world.scratchpad.immigrationTimer += dt;
    
    if (world.scratchpad.immigrationTimer > IMMIGRATION_INTERVAL) {
      world.scratchpad.immigrationTimer = 0;
      
      if (world.creatures.length >= getGlobalPopulationCap(world.worldWidth, world.worldHeight)) return;

      let herbivores = 0, carnivores = 0, omnivores = 0;
      for (const c of world.creatures) {
         if (c.health > 0) {
           if (c.diet === 'HERBIVORE') herbivores++;
           else if (c.diet === 'CARNIVORE') carnivores++;
           else if (c.diet === 'OMNIVORE') omnivores++;
         }
      }

      // Exactly one founding pair, never a horde: a bigger wave overshoots the
      // carrying capacity and the ensuing predator boom crashes everything.
      const queuePair = (diet: DietType) => {
        if (cooldowns.has(diet)) return;
        world.scratchpad.pendingImmigrations!.push(diet, diet);
        cooldowns.set(diet, IMMIGRATION_COOLDOWN);
      };

      // ── Herbivores: only send when carnivores ≤ 3 so immigrants can survive long enough to breed ──
      if (herbivores === 0 && carnivores <= 3) queuePair('HERBIVORE');

      // ── Carnivore: apex migrant — needs prey to found a line ──
      if (carnivores === 0 && herbivores >= 3) queuePair('CARNIVORE');

      // ── Omnivore: send pair when not too many carnivores around ──
      if (omnivores === 0 && carnivores <= 5) queuePair('OMNIVORE');
    }
  }
}
