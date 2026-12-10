import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useGameLoop } from './useGameLoop'
import { simulate } from './simulate'
import { worldRef } from './worldRef'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { createMockWorld, createMockCreature } from '../test/factories'

vi.mock('./simulate', () => ({ simulate: vi.fn() }))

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
})

