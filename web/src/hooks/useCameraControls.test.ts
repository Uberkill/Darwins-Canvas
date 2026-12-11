import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { useCameraControls } from './useCameraControls'
import { useUIStore } from '../store/useUIStore'
import { worldRef } from '../engine/worldRef'
import { createMockWorld } from '../test/factories'

const keys = () => useUIStore.getState().keys

describe('useCameraControls keyboard handling', () => {
  beforeEach(() => {
    useUIStore.setState({
      keys: { up: false, down: false, left: false, right: false },
      isPanelOpen: false,
      isTutorialOpen: false,
      isPauseMenuOpen: false,
      isOnboardingOpen: false,
      isStatsOpen: false,
      confirmDialog: null,
      cameraMode: 'FREE',
    })
  })

  it('pans on key down', () => {
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
    expect(keys().up).toBe(true)
  })

  it('clears a held key even when it is released over an input', () => {
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
    expect(keys().up).toBe(true)

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true }))

    // Ignoring this key up left the camera panning forever.
    expect(keys().up).toBe(false)
    input.remove()
  })

  it('clears every key when the window loses focus', () => {
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(keys().left).toBe(true)

    window.dispatchEvent(new Event('blur'))

    expect(keys().left).toBe(false)
  })

  it('does not pan while a modal is open', () => {
    useUIStore.setState({ isPauseMenuOpen: true })
    renderHook(() => useCameraControls())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))
    expect(keys().right).toBe(false)
  })

  it('clears each key on key up', () => {
    renderHook(() => useCameraControls())
    const cases: Array<[string, 'up' | 'down' | 'left' | 'right']> = [
      ['ArrowUp', 'up'], ['ArrowDown', 'down'], ['ArrowLeft', 'left'], ['ArrowRight', 'right'],
      ['w', 'up'], ['s', 'down'], ['a', 'left'], ['d', 'right'],
    ]

    for (const [key, dir] of cases) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key }))
      expect(keys()[dir]).toBe(true)
      window.dispatchEvent(new KeyboardEvent('keyup', { key }))
      expect(keys()[dir]).toBe(false)
    }
  })

  it('pans the camera, scaled by zoom and pointer count', () => {
    worldRef.current = createMockWorld({ camera: { x: 100, y: 200, zoom: 2 } })
    const { result } = renderHook(() => useCameraControls())

    act(() => result.current.panCamera(20, 40, 2))

    expect(worldRef.current.camera.x).toBe(95) // 100 - (20 / 2) / 2
    expect(worldRef.current.camera.y).toBe(190) // 200 - (40 / 2) / 2
  })

  it('breaks out of tracking when panning', () => {
    worldRef.current = createMockWorld()
    useUIStore.setState({ cameraMode: 'TRACKING', selectedCreatureId: 'c1' })
    const { result } = renderHook(() => useCameraControls())

    act(() => result.current.panCamera(1, 1, 1))

    expect(useUIStore.getState().cameraMode).toBe('FREE')
    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })

  it('breaks out of tracking when a pan key is pressed', () => {
    useUIStore.setState({ cameraMode: 'TRACKING', selectedCreatureId: 'c1' })
    renderHook(() => useCameraControls())

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))

    expect(useUIStore.getState().cameraMode).toBe('FREE')
    expect(useUIStore.getState().selectedCreatureId).toBeNull()
  })

  it('zooms with the wheel delta and clamps the result', () => {
    worldRef.current = createMockWorld()
    useUIStore.setState({ targetZoom: 1 })
    const { result } = renderHook(() => useCameraControls())

    act(() => result.current.zoomCamera(-100))
    const zoomedIn = useUIStore.getState().targetZoom
    expect(zoomedIn).toBeGreaterThan(1)

    act(() => result.current.zoomCamera(-1e9))
    expect(Number.isFinite(useUIStore.getState().targetZoom)).toBe(true)
    expect(useUIStore.getState().targetZoom).toBeGreaterThanOrEqual(zoomedIn)
  })

  it('zooms by a pinch factor but ignores invalid ones', () => {
    worldRef.current = createMockWorld()
    useUIStore.setState({ targetZoom: 1 })
    const { result } = renderHook(() => useCameraControls())

    act(() => result.current.zoomByFactor(Number.NaN))
    act(() => result.current.zoomByFactor(0))
    expect(useUIStore.getState().targetZoom).toBe(1)

    act(() => result.current.zoomByFactor(1.5))
    expect(useUIStore.getState().targetZoom).toBeGreaterThan(1)
  })
})
