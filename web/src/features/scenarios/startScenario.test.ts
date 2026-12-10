import { describe, it, expect, vi, beforeEach } from 'vitest'
import { startScenario } from './startScenario'
import { worldRef, updateWorldDimensions, centerCamera, getAutoFitZoom } from '../../engine/worldRef'
import { resetWorld } from '../../engine/entityManager'
import { resetRandom, seedSession, random } from '../../engine/random'
import { createStarterCreature } from '../../engine/starterWorld'
import { TerrainGenerator } from '../../utils/terrainGenerator'
import { useEngineStore } from '../../store/useEngineStore'
import { useScenarioStore } from './useScenarioStore'
import { createMockWorld, createMockCreature } from '../../test/factories'
import type { Scenario } from './scenarioTypes'

vi.mock('../../engine/worldRef', () => ({
  worldRef: { current: null as unknown as ReturnType<typeof createMockWorld> },
  updateWorldDimensions: vi.fn(),
  centerCamera: vi.fn(),
  getAutoFitZoom: vi.fn(() => 1.5),
  TERRAIN_CELL_SIZE: 100,
}))

vi.mock('../../engine/entityManager', () => ({ resetWorld: vi.fn() }))
vi.mock('../../engine/random', () => ({
  random: vi.fn(() => 0.5),
  resetRandom: vi.fn(),
  seedSession: vi.fn(),
}))
vi.mock('../../engine/starterWorld', () => ({ createStarterCreature: vi.fn() }))
vi.mock('../../utils/terrainGenerator', () => ({
  TerrainGenerator: { generateAsync: vi.fn() },
}))

const scenario: Scenario = {
  id: 'run',
  scoreKey: 'run',
  name: 'Test Expedition',
  tagline: '',
  icon: 'Sun',
  setup: {
    mapType: 'pangaea',
    mapSize: 2,
    starters: [{ id: 's1' } as never],
    immigration: false,
    events: false,
    fixedSeed: 123,
    trackSubject: true,
  },
  rules: { objective: '', win: [], fail: [], score: () => 0 },
}

describe('startScenario', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    worldRef.current = createMockWorld({ worldWidth: 1000, worldHeight: 500 })
    ;(TerrainGenerator.generateAsync as any).mockResolvedValue(new Uint8Array(50))
    ;(createStarterCreature as any).mockImplementation((_world: unknown, starter: { id: string }) =>
      createMockCreature({ id: starter.id }))
    useEngineStore.setState({ activeSaveSlot: 'slot_1', pendingMapName: null })
    useScenarioStore.setState({ activeScenario: null, status: null })
  })

  it('boots a fresh seeded expedition world', async () => {
    await startScenario(scenario)

    expect(resetWorld).toHaveBeenCalledWith(worldRef.current)
    expect(updateWorldDimensions).toHaveBeenCalled()
    expect(resetRandom).toHaveBeenCalled()
    expect(seedSession).toHaveBeenCalledWith(123)

    // ceil(1000/100) x ceil(500/100)
    expect(TerrainGenerator.generateAsync).toHaveBeenCalledWith(
      10, 5, 'pangaea', expect.any(Function), expect.any(Function), random,
    )
    expect(worldRef.current.scratchpad.terrain).toBeInstanceOf(Uint8Array)
    expect(worldRef.current.flags.terrainChanged).toBe(true)

    expect(worldRef.current.scratchpad.immigrationDisabled).toBe(true)
    expect(worldRef.current.scratchpad.eventsDisabled).toBe(true)
    expect(worldRef.current.scratchpad.scenarioSubjectId).toBe('s1')

    expect(useEngineStore.getState().activeSaveSlot).toBeNull()
    expect(useEngineStore.getState().pendingMapName).toBe('Test Expedition')
    expect(useScenarioStore.getState().activeScenario).toBe(scenario)

    expect(centerCamera).toHaveBeenCalled()
    expect(getAutoFitZoom).toHaveBeenCalled()
    expect(worldRef.current.camera.zoom).toBe(1.5)
  })

  it('does not seed the PRNG when the scenario has no fixed seed', async () => {
    await startScenario({ ...scenario, setup: { ...scenario.setup, fixedSeed: undefined } })
    expect(seedSession).not.toHaveBeenCalled()
  })

  it('keeps the previous terrain when generation is aborted', async () => {
    const previous = new Uint8Array([1, 1]);
    worldRef.current.scratchpad.terrain = previous
    ;(TerrainGenerator.generateAsync as any).mockResolvedValue(null)

    await startScenario(scenario)

    expect(worldRef.current.scratchpad.terrain).toBe(previous)
  })
})
