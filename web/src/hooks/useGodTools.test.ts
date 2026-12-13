import { renderHook } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useGodTools } from './useGodTools'
import { worldRef } from '../engine/worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { createMockWorld, createMockCreature } from '../test/factories'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { HEAL_FAITH } from '../engine/settlements'
import { FEAR_PER_SMITE } from '../engine/devotion'

vi.mock('../engine/audioEngine', () => ({
  audio: {
    playGodTool: vi.fn(),
    playSpawn: vi.fn(),
    playUIClick: vi.fn(),
  },
}))

vi.mock('../renderer/imageCache', () => ({
  preloadImage: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../engine/reproduction', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../engine/reproduction')>()
  return { ...actual, spawnBaby: vi.fn() }
})

import { spawnBaby } from '../engine/reproduction'
import { audio } from '../engine/audioEngine'

const pendingCreature = {
  drawingData: 'data:image/png;base64,abc',
  name: 'Testy',
  size: 'MEDIUM' as const,
  movement: 'CRAWLER' as const,
  diet: 'HERBIVORE' as const,
  decals: [],
}

describe('useGodTools', () => {
  beforeEach(() => {
    worldRef.current = createMockWorld({ worldWidth: 2000, worldHeight: 1000 })
    worldRef.current.journal = []
    useEngineStore.setState({ pendingCreature: null, activeSaveSlot: null })
    useUIStore.setState({
      selectedCreatureId: null,
      cameraMode: 'FREE',
      targetZoom: 1,
    })
    vi.mocked(spawnBaby).mockReset()
    useRewardsStore.setState({ unlocks: [] })
  })

  it('summons the pending creature at the tap and consumes it', () => {
    useEngineStore.getState().queueCreature(pendingCreature)
    const { result } = renderHook(() => useGodTools())

    const handled = result.current.handleSummon({ x: 300, y: 400 })

    expect(handled).toBe(true)
    const summoned = worldRef.current.creatures.find((c) => c.x === 300 && c.y === 400)
    expect(summoned?.name).toBe('Testy')
    expect(useEngineStore.getState().pendingCreature).toBeNull()
    expect(worldRef.current.journal?.some((e) => e.textKey === 'summon')).toBe(true)
  })

  it('does nothing when there is no pending creature', () => {
    const { result } = renderHook(() => useGodTools())
    expect(result.current.handleSummon({ x: 1, y: 2 })).toBe(false)
  })

  it('smites the clicked creature', () => {
    const victim = createMockCreature({ id: 'victim' })
    worldRef.current.creatures = [victim]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, 'victim', 'SMITE')

    expect(worldRef.current.scratchpad.deletedCreatureIds.has('victim')).toBe(true)
    expect(worldRef.current.journal?.some((e) => e.textKey === 'smite')).toBe(true)
    expect(worldRef.current.devotion.fear).toBe(FEAR_PER_SMITE)
  })

  it('heals the clicked creature to full', () => {
    const hurt = createMockCreature({ id: 'hurt', health: 1, hunger: 5 })
    hurt.maxHealth = 120
    hurt.maxStamina = 90
    hurt.stamina = 0
    worldRef.current.creatures = [hurt]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, 'hurt', 'HEAL')

    expect(hurt.health).toBe(120)
    expect(hurt.stamina).toBe(90)
    expect(hurt.hunger).toBeGreaterThanOrEqual(80)
  })

  it('credits faith when healing', () => {
    const hurt = createMockCreature({ id: 'hurt', health: 1 })
    worldRef.current.creatures = [hurt]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, 'hurt', 'HEAL')

    expect(worldRef.current.devotion.faith).toBe(HEAL_FAITH)
  })

  it('blesses the living for faith', () => {
    worldRef.current.devotion = { faith: 10, fear: 0 }
    const near = createMockCreature({ id: 'near', x: 100, y: 100, health: 10, hunger: 10 })
    const far = createMockCreature({ id: 'far', x: 1000, y: 1000, health: 10, hunger: 10 })
    worldRef.current.creatures = [near, far]
    worldRef.current.plants = []
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 100, y: 100 }, null, 'BLESS')

    expect(worldRef.current.devotion.faith).toBe(0)
    expect(near.health).toBe(near.maxHealth)
    expect(near.hunger).toBe(50)
    expect(far.health).toBe(10)
    expect(worldRef.current.plants).toHaveLength(3)
    expect(worldRef.current.journal?.some((e) => e.textKey === 'bless')).toBe(true)
  })

  it('strikes dread for fear', () => {
    worldRef.current.devotion = { faith: 0, fear: 10 }
    const near = createMockCreature({ id: 'near', x: 100, y: 100, panicTimer: 0 })
    const far = createMockCreature({ id: 'far', x: 1000, y: 1000, panicTimer: 0 })
    worldRef.current.creatures = [near, far]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 100, y: 100 }, null, 'DREAD')

    expect(worldRef.current.devotion.fear).toBe(0)
    expect(near.panicTimer).toBe(4)
    expect(far.panicTimer).toBe(0)
    expect(worldRef.current.journal?.some((e) => e.textKey === 'dread')).toBe(true)

    near.panicTimer = 0
    worldRef.current.powers = ['long-night']
    worldRef.current.devotion.fear = 10
    result.current.handleGodToolClick({ x: 100, y: 100 }, null, 'DREAD')
    expect(near.panicTimer).toBe(7)
  })

  it('does nothing for a power that cannot be paid for', () => {
    worldRef.current.devotion = { faith: 0, fear: 0 }
    const near = createMockCreature({ id: 'near', x: 100, y: 100, panicTimer: 0 })
    worldRef.current.creatures = [near]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 100, y: 100 }, null, 'DREAD')

    expect(near.panicTimer).toBe(0)
  })

  it('drops food at the clicked point', () => {
    const { result } = renderHook(() => useGodTools())
    result.current.handleGodToolClick({ x: 111, y: 222 }, null, 'FEED')

    const food = worldRef.current.plants.find((p) => p.x === 111 && p.y === 222)
    expect(food?.type).toBe('PLANT')
  })

  it('selects and tracks a clicked creature with the pointer tool', () => {
    const { result } = renderHook(() => useGodTools())
    result.current.handleGodToolClick({ x: 0, y: 0 }, 'target-1', 'POINTER')

    expect(useUIStore.getState().selectedCreatureId).toBe('target-1')
    expect(useUIStore.getState().cameraMode).toBe('TRACKING')
  })

  it('refuses to clone at the population cap', () => {
    // A tiny world has a cap of 0, so any creature is already at the cap.
    worldRef.current = createMockWorld({ worldWidth: 100, worldHeight: 100 })
    worldRef.current.journal = []
    worldRef.current.creatures = [createMockCreature({ id: 'parent' })]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, 'parent', 'CLONE')

    expect(worldRef.current.creatures).toHaveLength(1)
  })

  it('clones a creature and records the birth', () => {
    const parent = createMockCreature({ id: 'parent', diet: 'CARNIVORE', health: 50, hunger: 30, reproductionCooldown: 5 })
    worldRef.current.creatures = [parent]
    const baby = createMockCreature({ id: 'baby', diet: 'CARNIVORE', x: 10, y: 10, health: 1, hunger: 1, maxHealth: 100 })
    vi.mocked(spawnBaby).mockReturnValue(baby)
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, 'parent', 'CLONE')

    expect(spawnBaby).toHaveBeenCalledWith(parent, worldRef.current.worldWidth, worldRef.current.worldHeight, 5)
    // The parent's vitals are restored and the clone starts healthy.
    expect(parent.health).toBe(50)
    expect(parent.hunger).toBe(30)
    expect(baby.health).toBe(baby.maxHealth)
    expect(baby.hunger).toBe(100)
    expect(worldRef.current.creatures).toContain(baby)
    expect(worldRef.current.analytics.currentSecondAccumulator.birthsCarn).toBe(1)
    expect(worldRef.current.journal?.some((e) => e.textKey === 'clone')).toBe(true)
    expect(worldRef.current.visualEffects).toHaveLength(1)
    expect(worldRef.current.visualEffects![0].type).toBe('SPAWN')
    expect(audio.playGodTool).toHaveBeenCalledWith('CLONE')
  })

  it('does nothing when the clone target no longer exists', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'other' })]
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, 'gone', 'CLONE')

    expect(spawnBaby).not.toHaveBeenCalled()
  })

  it('drops a lure at the clicked point', () => {
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 10, y: 20 }, null, 'LURE')

    expect(worldRef.current.activeLure).toEqual({ x: 10, y: 20, timer: 2 })
    expect(worldRef.current.journal?.some((e) => e.textKey === 'lure')).toBe(true)
  })

  it('starts a grab, idles the target and captures the pointer', () => {
    const target = createMockCreature({ id: 'grab', state: 'MOVING' })
    worldRef.current.creatures = [target]
    const capture = vi.fn()
    const { result } = renderHook(() => useGodTools())

    result.current.handleGrabStart('grab', capture)

    expect(worldRef.current.draggedEntityId).toBe('grab')
    expect(target.state).toBe('IDLE')
    expect(capture).toHaveBeenCalled()
  })

  it('plants a thicket block at the clicked point', () => {
    worldRef.current.scratchpad.terrain = new Uint8Array(20 * 10)
    worldRef.current.scratchpad.terrainWidth = 20
    worldRef.current.scratchpad.terrainHeight = 10
    worldRef.current.flags.terrainChanged = false
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 250, y: 250 }, null, 'THICKET')

    // Cell (2,2) and its 3x3 neighbourhood become cover.
    expect(worldRef.current.scratchpad.terrain![1 * 20 + 1]).toBe(4)
    expect(worldRef.current.scratchpad.terrain![2 * 20 + 2]).toBe(4)
    expect(worldRef.current.scratchpad.terrain![3 * 20 + 3]).toBe(4)
    expect(worldRef.current.flags.terrainChanged).toBe(true)
    expect(worldRef.current.journal?.some((e) => e.textKey === 'thicket')).toBe(true)
  })

  it('clamps thicket painting at the map edge', () => {
    worldRef.current.scratchpad.terrain = new Uint8Array(20 * 10)
    worldRef.current.scratchpad.terrainWidth = 20
    worldRef.current.scratchpad.terrainHeight = 10
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 0, y: 0 }, null, 'THICKET')

    expect(worldRef.current.scratchpad.terrain![0]).toBe(4)
    expect(worldRef.current.scratchpad.terrain![2 * 20]).toBe(0) // below the block
  })

  it('does not re-plant or log an all-thicket block', () => {
    worldRef.current.scratchpad.terrain = new Uint8Array(20 * 10).fill(4)
    worldRef.current.scratchpad.terrainWidth = 20
    worldRef.current.scratchpad.terrainHeight = 10
    worldRef.current.flags.terrainChanged = false
    worldRef.current.journal = []
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 250, y: 250 }, null, 'THICKET')

    expect(worldRef.current.flags.terrainChanged).toBe(false)
    expect(worldRef.current.journal).toHaveLength(0)
  })

  it('does nothing for thicket without terrain', () => {
    worldRef.current.scratchpad.terrain = undefined
    const { result } = renderHook(() => useGodTools())

    expect(() => result.current.handleGodToolClick({ x: 10, y: 10 }, null, 'THICKET')).not.toThrow()
  })

  it('paints a wider thicket with Deep Thicket researched', () => {
    worldRef.current.scratchpad.terrain = new Uint8Array(20 * 10)
    worldRef.current.scratchpad.terrainWidth = 20
    worldRef.current.scratchpad.terrainHeight = 10
    useRewardsStore.setState({ unlocks: ['research:deep-thicket'] })
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 450, y: 450 }, null, 'THICKET')

    // Cell (4,4) and its 5x5 neighbourhood become cover.
    expect(worldRef.current.scratchpad.terrain![2 * 20 + 2]).toBe(4)
    expect(worldRef.current.scratchpad.terrain![6 * 20 + 6]).toBe(4)
    expect(worldRef.current.scratchpad.terrain![7 * 20 + 7]).toBe(0)
  })

  it('blooms a small cluster of plants around the tap', () => {
    worldRef.current.plants = []
    const { result } = renderHook(() => useGodTools())

    result.current.handleGodToolClick({ x: 500, y: 500 }, null, 'BLOOM')

    expect(worldRef.current.plants).toHaveLength(5)
    expect(worldRef.current.journal?.some((e) => e.textKey === 'bloom')).toBe(true)
    for (const plant of worldRef.current.plants) {
      expect(plant.growthStage).toBe(1)
      expect(plant.x).toBeGreaterThan(0)
      expect(plant.x).toBeLessThan(worldRef.current.worldWidth)
      expect(plant.y).toBeGreaterThan(0)
      expect(plant.y).toBeLessThan(worldRef.current.worldHeight)
    }
    expect(audio.playGodTool).toHaveBeenCalledWith('FEED')
  })
})
