import { random } from '../random';
import type { WorldState } from '../../types'
import { evaluateThoughts } from '../ai/Thoughts'
import { calculateBoids } from '../ai/Boids'
import { MAX_STEERING_FORCE } from '../../constants'
import { findLandDirection } from '../terrainQuery'

export const NavigationSystem = {
  update(world: WorldState, dt: number, globalSightPenalty: number) {
    for (let i = 0; i < world.creatures.length; i++) {
      const c = world.creatures[i]
      if (c.id === world.draggedEntityId) {
        c.direction.vx = 0
        c.direction.vy = 0
        continue
      }
      
      if (c.panicTimer > 0) {
        c.panicTimer = Math.max(0, c.panicTimer - dt)
      }

      // Drowning creatures abandon everything and swim for shore. Crawlers and
      // pacers take water damage (see LifeSystem); hoppers do not.
      if (c.movement !== 'HOPPER') {
        const escape = findLandDirection(world, c.x, c.y, 12)
        if (escape) {
          c.direction.vx = escape.vx
          c.direction.vy = escape.vy
          c.behavior = 'FLEEING'
          c.panicTimer = Math.max(c.panicTimer, 1.0)
          continue
        }
      }

      // Courting creatures dance around their partner instead of thinking.
      if ((c.courtshipTimer ?? 0) > 0 && c.mateId) {
        const mate = world.creatures.find((other) => other.id === c.mateId && other.health > 0)
        if (mate) {
          const dx = mate.x - c.x
          const dy = mate.y - c.y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const nx = dx / dist
          const ny = dy / dist
          const approach = dist > 90 ? 1 : dist < 50 ? -0.5 : 0
          // Close in or hold distance, always with a swirl.
          const vx = nx * approach - ny * 0.9
          const vy = ny * approach + nx * 0.9
          const mag = Math.sqrt(vx * vx + vy * vy) || 1
          c.direction.vx = vx / mag
          c.direction.vy = vy / mag
          c.behavior = 'COURTING'
          c.mood = 'LOVE'
          c.intent = `Dancing with ${mate.name}!`
          continue
        }
      }

      c.behavior = c.panicTimer > 0 ? 'FLEEING' : 'WANDERING'
      c.targetId = null

      // Carnivores get a 40% boost at night!
      const sightMult = c.diet === 'CARNIVORE' && globalSightPenalty < 0.9 ? 1.4 : globalSightPenalty;
      // Desperation sharpens the senses: up to +50% sight below 50 hunger.
      const hunger = Math.max(0, Math.min(100, c.hunger));
      const hungerSight = 1 + Math.max(0, (50 - hunger) / 50) * 0.5;
      c.sightRadius = c.baseStats.sightRadius * sightMult * hungerSight;

      const perception = evaluateThoughts(c, world, world.timeOfDay);
      const boids = calculateBoids(c, world);

      let forceX = 0;
      let forceY = 0;
      let remainingBudget = MAX_STEERING_FORCE;

      const accumulateForce = (fX: number, fY: number, cap: number = remainingBudget) => {
        if (remainingBudget <= 0 || cap <= 0) return;
        const budget = Math.min(remainingBudget, cap);
        const mag = Math.sqrt(fX*fX + fY*fY) || 1;
        if (mag <= budget) {
          forceX += fX;
          forceY += fY;
          remainingBudget -= mag;
        } else {
          forceX += (fX / mag) * budget;
          forceY += (fY / mag) * budget;
          remainingBudget -= budget;
        }
      };

      // 1. Separation (highest priority: don't crash into others), but never
      // more than half the budget when there is a goal - in a dense herd the
      // separation force used to starve fleeing and foraging completely.
      const hasGoal = perception.targetId !== null;
      const separationCap = hasGoal ? MAX_STEERING_FORCE * 0.5 : MAX_STEERING_FORCE;
      if (boids.sepX !== 0 || boids.sepY !== 0) {
        // We use the raw accumulated penetration vectors. 
        // Small overlaps = small force. Deep overlaps = massive force that eats the whole budget.
        accumulateForce(boids.sepX * MAX_STEERING_FORCE, boids.sepY * MAX_STEERING_FORCE, separationCap);
      }

      // 2. Fleeing / Foraging / Lure
      if (perception.targetType) {
        c.targetId = perception.targetId;
        if (perception.targetType === 'FLEE') {
          c.behavior = 'FLEEING';
          c.panicTimer = 3.0; // Stay panicked for 3 seconds even if sight is lost
        }
        else if (perception.targetType === 'LURE') c.behavior = 'WANDERING';
        else if (perception.targetType === 'CARE') c.behavior = 'CARING';
        else c.behavior = 'FORAGING';

        let dX = c.x - perception.targetX;
        let dY = c.y - perception.targetY;
        if (dX === 0 && dY === 0) { dX = 0.1; dY = 0.1; }
        const dist = Math.sqrt(dX*dX + dY*dY) || 1;

        if (perception.targetType === 'FLEE') {
          const desiredX = dX / dist;
          const desiredY = dY / dist;
          const urgency = 1 - Math.min(1, dist / Math.max(1, c.sightRadius));
          const applyForce = MAX_STEERING_FORCE * (0.5 + 0.5 * urgency) * 2.0;
          accumulateForce(desiredX * applyForce, desiredY * applyForce);
        } else {
          // FORAGE or LURE (seek)
          const desiredX = -dX / dist;
          const desiredY = -dY / dist;
          let force = MAX_STEERING_FORCE;
          if (perception.targetType === 'LURE') force = MAX_STEERING_FORCE * 2; // Strong lure pull
          else if (perception.targetType === 'CARE') force = MAX_STEERING_FORCE * 0.6; // Gentle hover
          accumulateForce(desiredX * force, desiredY * force);
        }
      }

      // 3. Herding: Alignment & Cohesion (Only if not fleeing!)
      if (c.mood !== 'SCARED' && boids.boidCount > 0) {
        accumulateForce(boids.alignX * MAX_STEERING_FORCE * 0.8, boids.alignY * MAX_STEERING_FORCE * 0.8);
        accumulateForce(boids.cohX * MAX_STEERING_FORCE * 0.5, boids.cohY * MAX_STEERING_FORCE * 0.5);
      }

      // 4. Wall Repulsion (Lowest Priority: gentle push away from edges)
      // This prevents creatures from stuttering/sticking against the world boundary.
      // The hard snap in applyWallBounds is a last resort; this keeps them from reaching it.
      const WALL_REPEL_DIST = 80; // px from edge where repulsion starts
      const wx = world.worldWidth;
      const wy = world.worldHeight;
      let wallX = 0, wallY = 0;
      if (c.x < WALL_REPEL_DIST)            wallX = +(1 - c.x / WALL_REPEL_DIST);
      if (c.x > wx - WALL_REPEL_DIST)       wallX = -(1 - (wx - c.x) / WALL_REPEL_DIST);
      if (c.y < WALL_REPEL_DIST)            wallY = +(1 - c.y / WALL_REPEL_DIST);
      if (c.y > wy - WALL_REPEL_DIST)       wallY = -(1 - (wy - c.y) / WALL_REPEL_DIST);
      if (wallX !== 0 || wallY !== 0) {
        accumulateForce(wallX * MAX_STEERING_FORCE * 0.6, wallY * MAX_STEERING_FORCE * 0.6);
      }

      // Apply accumulated steering forces

      if (forceX !== 0 || forceY !== 0) {
        c.direction.vx += forceX * dt
        c.direction.vy += forceY * dt
        const mag = Math.sqrt(c.direction.vx*c.direction.vx + c.direction.vy*c.direction.vy)
        if (mag === 0) {
          const angle = random() * Math.PI * 2
          c.direction.vx = Math.cos(angle)
          c.direction.vy = Math.sin(angle)
        } else {
          c.direction.vx /= mag
          c.direction.vy /= mag
        }
      }
    }
  }
}
