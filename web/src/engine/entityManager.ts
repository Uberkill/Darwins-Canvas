import type { Creature, Plant, Structure, WorldState } from '../types'
import { releaseImage } from '../renderer/imageCache'
import { CAMERA_TILT } from '../constants'
import { TrackingManager } from '../features/tracking/trackingManager'
import { resetAnalytics } from './worldRef'
import { registerLineage, markLineageDeath } from './lineage'
import { ensureCreatureClan } from './clans'
import { GRIEF_DURATION } from '../constants'
import { useHallOfFameStore } from '../features/hallOfFame/useHallOfFameStore'

// Fast monotonic counter for plant IDs.
// Plants only exist within a single session — they are never written to
// IndexedDB — so a simple integer ID is safe and avoids crypto.randomUUID()
// GC pressure in the hot simulation path.
let _plantIdCounter = 0;
export function nextPlantId(): string { return 'p' + (++_plantIdCounter) }

/**
 * Safely adds a creature to the world.
 */
export function spawnCreature(world: WorldState, creature: Creature): void {
  // Every creature belongs to a culture: inherited, joined or founded here.
  ensureCreatureClan(world, creature)
  registerLineage(world, creature)
  world.creatures.push(creature)
}

/**
 * Safely adds a plant to the world.
 */
export function spawnPlant(world: WorldState, plant: Plant): void {
  world.plants.push(plant)
}

/**
 * Safely adds a structure to the world.
 */
export function spawnStructure(world: WorldState, structure: Structure): void {
  if (!world.structures) world.structures = []
  world.structures.push(structure)
}

/** Flags a structure for deletion; `flushDeadEntities` removes it. */
export function killStructure(world: WorldState, id: string): void {
  world.scratchpad.deletedStructureIds.add(id)
}

/**
 * Flags a creature for deletion, deferring the actual array mutation to `flushDeadEntities`.
 */
export function killCreature(world: WorldState, id: string): void {
  world.scratchpad.deletedCreatureIds.add(id)
}

/**
 * Flags a plant for deletion, deferring the actual array mutation to `flushDeadEntities`.
 */
export function killPlant(world: WorldState, id: string): void {
  world.scratchpad.deletedPlantIds.add(id)
}

/**
 * Clears all creatures and plants from the world. Used when returning to the title screen.
 */
export function clearEntities(world: WorldState): void {
  for (const c of world.creatures) {
    releaseImage(c.id)
  }
  world.creatures = []
  world.plants = []
  world.structures = []
  world.scratchpad.deletedCreatureIds.clear()
  world.scratchpad.deletedPlantIds.clear()
  world.scratchpad.deletedStructureIds?.clear()
  world.scratchpad.workOrders = undefined
  world.draggedEntityId = null
  world.hoveredEntityId = null
}

/**
 * Fully resets the world state to defaults. Used when returning to the title screen.
 */
export function resetWorld(world: WorldState): void {
  clearEntities(world)
  resetAnalytics(world)
  world.visualEffects = []
  world.timeOfDay = 0.1
  world.activeLure = null
  world.journal = []
  world.lineage = []
  world.clans = []
  world.structures = []
  world.relations = []
  world.devotion = { faith: 0, fear: 0 }
  world.powers = []
  world.scratchpad.journalTimer = 0
  world.scratchpad.lastDietCounts = undefined
  world.scratchpad.lastWeather = undefined
  world.scratchpad.maxGenerationSeen = 0
  // Transient AI/pacing state keyed by creature id (or queued for the next
  // drain) must not survive into a different world: stale locks hold old
  // Creature objects and can target ghosts after loading a save.
  world.scratchpad.targetLock = undefined
  world.scratchpad.foodMemory = undefined
  world.scratchpad.warParties = undefined
  world.scratchpad.warTimers = undefined
  world.scratchpad.tradeTimers = undefined
  world.scratchpad.experiment = undefined
  world.scratchpad.lastExperiment = undefined
  world.scratchpad.lesson = undefined
  world.scratchpad.lastSettlementStages = undefined
  world.scratchpad.pendingImmigrations = []
  world.scratchpad.immigrationTimer = 0
  world.scratchpad.rainUntil = undefined
  world.plantSpawnTimer = 0
  world.scratchpad.immigrationDisabled = false
  world.scratchpad.scenarioSubjectId = undefined
  world.scratchpad.eventsDisabled = false
  world.scratchpad.nextEventAt = undefined
  world.scratchpad.pendingEvent = undefined
  world.scratchpad.activeEvent = undefined
  world.scratchpad.plagueVictims = undefined
  world.scratchpad.lastEventType = undefined
  world.scratchpad.lastEventAt = undefined
  // Center camera on the visual floor center, not the world origin corner.
  // camera.y = worldHeight/2 * CAMERA_TILT puts the midpoint of the tilted floor in center screen.
  world.camera = {
    x: world.worldWidth / 2,
    y: (world.worldHeight * CAMERA_TILT) / 2,
    zoom: 1 / CAMERA_TILT
  }
}

/**
 * Replaces the entire entity list (used during loading saves).
 */
export function setEntities(world: WorldState, creatures: Creature[], plants: Plant[]): void {
  clearEntities(world)
  world.creatures = creatures
  world.plants = plants
}

/**
 * Processes all deferred deletions.
 * This should be called exactly once at the very end of the simulation loop
 * to prevent mid-frame array mutation bugs (which causes skipping elements in loops).
 */
export function flushDeadEntities(world: WorldState): void {
  if (world.scratchpad.deletedCreatureIds.size > 0) {
    for (let i = world.creatures.length - 1; i >= 0; i--) {
      const c = world.creatures[i];
      if (world.scratchpad.deletedCreatureIds.has(c.id)) {
        // Tag & Track hook
        TrackingManager.checkDeath(c);
        markLineageDeath(world, c.id)
        // Every death passes here, combat or natural: the one place a legend
        // can be recorded without double-counting.
        useHallOfFameStore.getState().record(world, c)
        world.scratchpad.targetLock?.delete(c.id)
        world.scratchpad.foodMemory?.delete(c.id)
        // A bonded mate mourns the loss.
        for (const other of world.creatures) {
          if (other.id !== c.id && (other.mateId === c.id || other.bondId === c.id)) {
            other.mateId = null
            other.bondId = null
            other.griefTimer = GRIEF_DURATION
          }
        }
        releaseImage(c.id)
        if (world.draggedEntityId === c.id) world.draggedEntityId = null
        if (world.hoveredEntityId === c.id) world.hoveredEntityId = null
        // O(1) swap-and-pop instead of O(N) splice.
        // Array order is intentionally unstable — no system relies on it.
        world.creatures[i] = world.creatures[world.creatures.length - 1]
        world.creatures.pop()
      }
    }
    world.scratchpad.deletedCreatureIds.clear()
  }

  if (world.scratchpad.deletedPlantIds.size > 0) {
    for (let i = world.plants.length - 1; i >= 0; i--) {
      if (world.scratchpad.deletedPlantIds.has(world.plants[i].id)) {
        // O(1) swap-and-pop
        world.plants[i] = world.plants[world.plants.length - 1]
        world.plants.pop()
      }
    }
    world.scratchpad.deletedPlantIds.clear()
  }

  const deletedStructureIds = world.scratchpad.deletedStructureIds
  if (deletedStructureIds && deletedStructureIds.size > 0 && world.structures) {
    for (let i = world.structures.length - 1; i >= 0; i--) {
      if (deletedStructureIds.has(world.structures[i].id)) {
        world.structures[i] = world.structures[world.structures.length - 1]
        world.structures.pop()
      }
    }
    deletedStructureIds.clear()
  }
}
