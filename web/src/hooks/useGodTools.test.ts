import { renderHook } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useGodTools } from './useGodTools'
import { worldRef } from '../engine/worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { createMockWorld, createMockCreature } from '../test/factories'

vi.mock('../engine/audioEngine', () => ({
  audio: {
    playGodTool: vi.fn(),
    playSpawn: vi.fn(),
  },
}))

vi.mock('../renderer/imageCache', () => ({
  preloadImage: vi.fn().mockResolvedValue(undefined),
}))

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
})
