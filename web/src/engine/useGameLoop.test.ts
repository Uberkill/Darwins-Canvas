import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useGameLoop } from './useGameLoop'
import { simulate } from './simulate'
import { worldRef } from './worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { createMockWorld, createMockCreature } from '../test/factories'
import { getCollectionMetadata, getCollectionBlob } from '../features/collection/collectionDB'
import { findLandSpawnPoint } from './spawnPoint'
import { spawnCreature } from './entityManager'
import { buildCreature } from './creatureFactory'
import { pushJournal } from './journal'

vi.mock('./simulate', () => ({ simulate: vi.fn() }))

vi.mock('../features/collection/collectionDB', () => ({
  getCollectionMetadata: vi.fn(),
  getCollectionBlob: vi.fn(),
}))
vi.mock('./spawnPoint', () => ({ findLandSpawnPoint: vi.fn() }))
vi.mock('./entityManager', () => ({ spawnCreature: vi.fn() }))
vi.mock('./creatureFactory', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./creatureFactory')>()
  return { ...actual, buildCreature: vi.fn() }
})
vi.mock('./journal', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./journal')>()
  return { ...actual, pushJournal: vi.fn() }
})

const { rendererInstances } = vi.hoisted(() => ({
  rendererInstances: [] as Array<{ draw: ReturnType<typeof vi.fn> }>,
}))
vi.mock('../renderer/Renderer', () => ({
  GameRenderer: class {
    draw = vi.fn()
    resize = vi.fn()
    dispose = vi.fn()
    constructor() {
      rendererInstances.push(this)
    }
  },
}))

const FRAME = 1000 / 60

describe('useGameLoop', () => {
  let frames: FrameRequestCallback[]

  beforeEach(() => {
    vi.clearAllMocks()
    rendererInstances.length = 0
    frames = []
    vi.stubGlobal('requestAnimationFrame', vi.fn((cb: FrameRequestCallback) => {
      frames.push(cb)
      return frames.length
    }))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())

    worldRef.current = createMockWorld({ creatures: [createMockCreature({ id: 'c1' })] })
    useEngineStore.setState({ timeScale: 1, activeSaveSlot: null })
    useUIStore.setState({ isPanelOpen: false, isTutorialOpen: false, isPauseMenuOpen: false, isOnboardingOpen: false, isTabBlocked: false })
    vi.mocked(getCollectionMetadata).mockResolvedValue([])
    vi.mocked(getCollectionBlob).mockResolvedValue(null)
    vi.mocked(findLandSpawnPoint).mockReturnValue({ x: 0, y: 0 })
    vi.mocked(buildCreature).mockReturnValue(createMockCreature({ id: 'migrant-1', name: 'Migrant' }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Runs one animation frame with the given timestamp. */
  const runFrame = (timestamp: number) => {
    const cb = frames.shift()
    expect(cb, 'a frame was scheduled').toBeDefined()
    act(() => cb!(timestamp))
  }

  const rendererDraw = () => rendererInstances[rendererInstances.length - 1].draw

  it('runs exactly one fixed simulation step per frame at 1x', () => {
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)
    runFrame(1000 + FRAME + 1)

    expect(simulate).toHaveBeenCalledTimes(1)
  })

  it('scales the number of steps with timeScale', () => {
    useEngineStore.setState({ timeScale: 2 })
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)
    runFrame(1000 + FRAME + 1)

    expect(simulate).toHaveBeenCalledTimes(2)
  })

  it('caps the catch-up steps after a long stall', () => {
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)
    runFrame(6000) // dt is capped at 100ms: 5 full 16.67ms steps fit, not 300

    expect(simulate).toHaveBeenCalledTimes(5)
  })

  it('does not simulate while a modal is open', () => {
    useUIStore.setState({ isPanelOpen: true })
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)
    runFrame(1000 + FRAME + 1)

    expect(simulate).not.toHaveBeenCalled()
  })

  it('throttles repaints while paused but not while running', () => {
    const canvasRef = { current: document.createElement('canvas') }
    const { unmount } = renderHook(() => useGameLoop(canvasRef, true))

    for (let i = 0; i <= 5; i++) runFrame(1000 + i * 16)
    expect(rendererDraw().mock.calls).toHaveLength(6)
    unmount()

    // Fresh mount, paused: ~10fps instead of one draw per frame.
    vi.clearAllMocks()
    frames = []
    useUIStore.setState({ isPanelOpen: true })
    renderHook(() => useGameLoop(canvasRef, true))
    for (let i = 0; i <= 5; i++) runFrame(1000 + i * 16)
    expect(rendererDraw().mock.calls).toHaveLength(1)
  })

  it('caps the accumulator at one real second of scaled time', () => {
    useEngineStore.setState({ timeScale: 20 })
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)
    runFrame(6000) // dtRaw capped at 100ms -> 2000ms scaled -> accumulator capped at 1000

    expect(simulate).toHaveBeenCalledTimes(60) // the per-frame step cap
  })

  it('logs and survives a simulation error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(simulate).mockImplementationOnce(() => { throw new Error('boom') })
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)
    runFrame(1017)

    expect(error).toHaveBeenCalledWith('Game loop error:', expect.any(Error))
    error.mockRestore()
  })

  it('resizes the renderer with the window', () => {
    const canvasRef = { current: document.createElement('canvas') }
    renderHook(() => useGameLoop(canvasRef, true))

    window.dispatchEvent(new Event('resize'))

    expect((rendererInstances[0] as any).resize).toHaveBeenCalledWith(window.innerWidth, window.innerHeight)
  })

  it('does nothing when the canvas is missing', () => {
    const canvasRef = { current: null }
    renderHook(() => useGameLoop(canvasRef, true))

    runFrame(1000)

    expect(simulate).not.toHaveBeenCalled()
  })

  describe('immigration queue', () => {
    /** Lets the fire-and-forget immigration fetch settle. */
    const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })

    it('spawns a saved creature and records it', async () => {
      const world = worldRef.current
      ;(world.scratchpad as any).pendingImmigrations = ['CARNIVORE']
      vi.mocked(getCollectionMetadata).mockResolvedValue([
        { id: 'm1', diet: 'HERBIVORE', name: 'Saved One', size: 'MEDIUM', movement: 'CRAWLER' } as any,
      ])
      vi.mocked(getCollectionBlob).mockResolvedValue({ drawingData: 'data:x', decals: [] } as any)
      vi.mocked(findLandSpawnPoint).mockReturnValue({ x: 5, y: 6 })
      vi.mocked(buildCreature).mockReturnValue(createMockCreature({ id: 'migrant-1', name: 'Saved One', diet: 'CARNIVORE' }))
      const canvasRef = { current: document.createElement('canvas') }
      renderHook(() => useGameLoop(canvasRef, true))

      runFrame(1000)
      await flush()

      expect((world.scratchpad as any).pendingImmigrations).toEqual([])
      expect(buildCreature).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Saved One', diet: 'CARNIVORE', drawingData: 'data:x' }),
        world.worldWidth,
        world.worldHeight,
      )
      expect(spawnCreature).toHaveBeenCalledWith(world, expect.objectContaining({ id: 'migrant-1' }))
      expect(pushJournal).toHaveBeenCalledWith(world, expect.objectContaining({ type: 'IMMIGRATION' }))
      expect(world.analytics.currentSecondAccumulator.birthsCarn).toBe(1)
    })

    it('falls back to a coloured circle when the collection is empty', async () => {
      ;(worldRef.current.scratchpad as any).pendingImmigrations = ['CARNIVORE']
      const canvasRef = { current: document.createElement('canvas') }
      renderHook(() => useGameLoop(canvasRef, true))

      runFrame(1000)
      await flush()

      expect(buildCreature).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Migrant Carnivore', drawingData: expect.stringContaining('image/svg+xml') }),
        worldRef.current.worldWidth,
        worldRef.current.worldHeight,
      )
      expect(spawnCreature).toHaveBeenCalled()
    })

    it('abandons the queue when the session changed mid-fetch', async () => {
      ;(worldRef.current.scratchpad as any).pendingImmigrations = ['HERBIVORE']
      let resolveMeta!: (value: any[]) => void
      vi.mocked(getCollectionMetadata).mockReturnValue(new Promise((resolve) => { resolveMeta = resolve }))
      const canvasRef = { current: document.createElement('canvas') }
      renderHook(() => useGameLoop(canvasRef, true))

      runFrame(1000)
      useEngineStore.setState({ activeSaveSlot: 'slot_2' })
      await act(async () => {
        resolveMeta([{ id: 'm1', diet: 'HERBIVORE', name: 'Saved', size: 'MEDIUM', movement: 'CRAWLER' } as any])
        await new Promise((resolve) => setTimeout(resolve, 0))
      })

      expect(spawnCreature).not.toHaveBeenCalled()
    })

    it('logs and survives a collection failure', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      ;(worldRef.current.scratchpad as any).pendingImmigrations = ['OMNIVORE']
      vi.mocked(getCollectionMetadata).mockRejectedValue(new Error('db gone'))
      const canvasRef = { current: document.createElement('canvas') }
      renderHook(() => useGameLoop(canvasRef, true))

      runFrame(1000)
      await flush()

      expect(error).toHaveBeenCalledWith('Failed to process async immigration', expect.any(Error))
      error.mockRestore()
    })
  })
})

