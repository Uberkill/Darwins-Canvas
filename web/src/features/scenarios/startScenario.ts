import { worldRef, updateWorldDimensions, centerCamera, getAutoFitZoom, TERRAIN_CELL_SIZE } from '../../engine/worldRef'
import { resetWorld, spawnCreature } from '../../engine/entityManager'
import { buildCreature } from '../../engine/creatureFactory'
import { random, resetRandom, seedSession } from '../../engine/random'
import { TerrainGenerator } from '../../utils/terrainGenerator'
import { useEngineStore } from '../../store/useEngineStore'
import { useUIStore } from '../../store/useUIStore'
import { useScenarioStore } from './useScenarioStore'
import type { DietType } from '../../types'
import type { Scenario } from './scenarioTypes'

const STARTER_COLORS: Record<DietType, string> = {
  HERBIVORE: '#00A67C',
  CARNIVORE: '#D84277',
  OMNIVORE: '#8E5BD0',
}

const STARTER_NAMES: Record<DietType, string> = {
  HERBIVORE: 'Grazer',
  CARNIVORE: 'Hunter',
  OMNIVORE: 'Scavenger',
}

function starterDrawing(diet: DietType): string {
  const color = STARTER_COLORS[diet]
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="${color}"/></svg>`
}

/**
 * Boots an expedition: fresh world, scenario terrain, starter creatures and a
 * seeded PRNG when the scenario provides one. Runs on the title screen, before
 * the game loop starts.
 */
export async function startScenario(scenario: Scenario): Promise<void> {
  const world = worldRef.current

  resetWorld(world)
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

  const spawned = scenario.setup.starters.map((starter) => {
    const creature = buildCreature({
      name: starter.name ?? STARTER_NAMES[starter.diet],
      diet: starter.diet,
      size: starter.size ?? 'MEDIUM',
      movement: starter.movement ?? 'CRAWLER',
      drawingData: starterDrawing(starter.diet),
      decals: [],
    }, world.worldWidth, world.worldHeight)
    spawnCreature(world, creature)
    return creature
  })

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
