import { worldRef, updateWorldDimensions, centerCamera, getAutoFitZoom, TERRAIN_CELL_SIZE } from '../../engine/worldRef'
import { resetWorld } from '../../engine/entityManager'
import { resetTimeline } from '../../engine/timeline'
import { random, resetRandom, seedSession } from '../../engine/random'
import { createStarterCreature } from '../../engine/starterWorld'
import { TerrainGenerator } from '../../utils/terrainGenerator'
import { useEngineStore } from '../../store/useEngineStore'
import { useUIStore } from '../../store/useUIStore'
import { useScenarioStore } from './useScenarioStore'
import type { Scenario } from './scenarioTypes'

/**
 * Boots an expedition: fresh world, scenario terrain, starter creatures and a
 * seeded PRNG when the scenario provides one. Runs on the title screen, before
 * the game loop starts.
 */
export async function startScenario(scenario: Scenario): Promise<void> {
  const world = worldRef.current

  resetWorld(world)
  resetTimeline()
  world.totalTime = 0
  world.weather = 'CLEAR'
  world.timeOfDay = 0.1
  world.mapSizeMultiplier = scenario.setup.mapSize
  world.scratchpad.immigrationTimer = 0
  world.scratchpad.pendingImmigrations = []
  updateWorldDimensions()

  resetRandom()
  if (scenario.setup.fixedSeed !== undefined) seedSession(scenario.setup.fixedSeed)

  const terrainWidth = Math.ceil(world.worldWidth / TERRAIN_CELL_SIZE)
  const terrainHeight = Math.ceil(world.worldHeight / TERRAIN_CELL_SIZE)
  const terrain = await TerrainGenerator.generateAsync(
    terrainWidth,
    terrainHeight,
    scenario.setup.mapType,
    () => {},
    () => false,
    random,
  )
  if (terrain) {
    world.scratchpad.terrain = terrain
    world.scratchpad.terrainWidth = terrainWidth
    world.scratchpad.terrainHeight = terrainHeight
    world.flags.terrainChanged = true
  }

  world.scratchpad.immigrationDisabled = !scenario.setup.immigration
  world.scratchpad.eventsDisabled = !scenario.setup.events
  world.scratchpad.scenarioSubjectId = undefined

  const spawned = scenario.setup.starters.map((starter) => createStarterCreature(world, starter))

  if (scenario.setup.trackSubject && spawned[0]) {
    world.scratchpad.scenarioSubjectId = spawned[0].id
  }

  centerCamera()
  const zoom = getAutoFitZoom()
  useUIStore.getState().setTargetZoom(zoom)
  world.camera.zoom = zoom

  useEngineStore.getState().setActiveSaveSlot(null)
  useEngineStore.getState().setPendingMapName(scenario.name)
  useEngineStore.getState().setTimeScale(1)
  useScenarioStore.getState().start(scenario)
}
