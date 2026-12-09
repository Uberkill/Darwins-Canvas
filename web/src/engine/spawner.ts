import { random } from './random';
import type { Plant, WorldState, Creature } from '../types'
import { getPlantCap, getPlantSpawnRate, PLANT_WOBBLE_SPEED, PLANT_GROWTH_RATE } from '../constants'
import { spawnPlant, killPlant, nextPlantId } from './entityManager'
import { TERRAIN_CELL_SIZE } from './worldRef'

/**
 * spawner.ts — plant spawning and growth logic.
 *
 * Plants spawn automatically at a fixed rate as long as the world
 * is below the cap. They grow from seedlings to full size, and
 * wobble organically each frame.
 *
 * Dropped MEAT is carrion, not flora: it does not count toward the plant
 * cap and rots away over time so corpses cannot permanently starve the map
 * of vegetation.
 */

// Terrain value -> chance a plant can take root there.
// 0=Water, 1=Dirt, 2=Grass, 3=Rock
const TERRAIN_FERTILITY: Record<number, number> = {
  0: 0.0,
  1: 0.3,
  2: 1.0,
  3: 0.05,
}

// growthStage on MEAT doubles as a rot timer: 1 -> 0 over three minutes.
const MEAT_ROT_RATE = 1 / 180

const scratchNearbyPlants: Plant[] = [];
const scratchNearbyCreatures: Creature[] = [];

export function tickPlantSpawner(world: WorldState, dt: number): void {
  // ─── Tick wobble, growth and carrion rot for existing plants ──────────────
  for (const plant of world.plants) {
    plant.wobblePhase += PLANT_WOBBLE_SPEED * dt
    if (plant.type === 'MEAT') {
      plant.growthStage -= MEAT_ROT_RATE * dt
      if (plant.growthStage <= 0) killPlant(world, plant.id)
    } else {
      plant.growthStage = Math.min(1, plant.growthStage + PLANT_GROWTH_RATE * dt)
    }
  }

  // ─── Spawn timer ──────────────────────────────────────────────────────────
  world.plantSpawnTimer -= dt
  if (world.plantSpawnTimer > 0) return

  let livingPlants = 0
  for (const plant of world.plants) {
    if (plant.type !== 'MEAT') livingPlants++
  }
  if (livingPlants >= getPlantCap(world.worldWidth, world.worldHeight)) {
    world.plantSpawnTimer = getPlantSpawnRate(world.worldWidth, world.worldHeight)
    return
  }

  // ─── Spawn a new plant ────────────────────────────────────────────────────
  const plant = createPlant(world)
  if (plant) {
    spawnPlant(world, plant)
  }
  world.plantSpawnTimer = getPlantSpawnRate(world.worldWidth, world.worldHeight)
}

function createPlant(world: WorldState): Plant | null {
  const margin = 50 // Increased so large creatures don't get stuck trying to reach it
  const radius = 15 // Approx plant radius for overlap checks

  // Try 10 times to find a clear spawn point
  for (let attempt = 0; attempt < 10; attempt++) {
    const x = margin + random() * (world.worldWidth - margin * 2)
    const y = margin + random() * (world.worldHeight - margin * 2)

    let blocked = false
    
    // Evaluate Terrain Fertility
    const tw = world.scratchpad.terrainWidth;
    const th = world.scratchpad.terrainHeight;
    const terrain = world.scratchpad.terrain;
    if (terrain && tw && th) {
      const px = Math.floor(x / TERRAIN_CELL_SIZE);
      const py = Math.floor(y / TERRAIN_CELL_SIZE);
      if (px >= 0 && px < tw && py >= 0 && py < th) {
        const val = terrain[py * tw + px];
        const spawnChance = TERRAIN_FERTILITY[val] ?? 0;
        
        if (random() > spawnChance) {
          blocked = true;
        }
      }
    }
    
    // The grid returns whole cells, so filter candidates by exact distance:
    // rejecting every plant in an intersecting 150px cell spaced vegetation
    // up to ~180px apart instead of the intended 30px.
    const plantClearance = radius + 15
    world.scratchpad.spatialGrid.getNearbyPlants(x, y, plantClearance, scratchNearbyPlants);
    for (const p of scratchNearbyPlants) {
      if (world.scratchpad.deletedPlantIds.has(p.id)) continue
      const dx = p.x - x
      const dy = p.y - y
      if (dx * dx + dy * dy < plantClearance * plantClearance) { blocked = true; break }
    }

    if (!blocked) {
      const creatureClearance = radius + 40
      world.scratchpad.spatialGrid.getNearbyCreatures(x, y, creatureClearance, scratchNearbyCreatures);
      for (const c of scratchNearbyCreatures) {
        if (world.scratchpad.deletedCreatureIds.has(c.id)) continue
        const dx = c.x - x
        const dy = c.y - y
        if (dx * dx + dy * dy < creatureClearance * creatureClearance) { blocked = true; break }
      }
    }

    if (!blocked) {
      return {
        id:          nextPlantId(),
        type:        'PLANT',
        x,
        y,
        growthStage: 0,
        wobblePhase: random() * Math.PI * 2,
      }
    }
  }

  // Could not find a clear spot
  return null
}
