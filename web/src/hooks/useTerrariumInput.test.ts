import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const camera = vi.hoisted(() => ({
  panCamera: vi.fn(),
  zoomCamera: vi.fn(),
  zoomByFactor: vi.fn(),
}))

const god = vi.hoisted(() => ({
  handleGodToolClick: vi.fn(),
  handleGrabStart: vi.fn(),
  handleSummon: vi.fn(() => false),
}))

const hit = vi.hoisted(() => ({
  pickCreatureAt: vi.fn(),
  pickStructureAt: vi.fn(),
}))

vi.mock('./useCameraControls', () => ({ useCameraControls: () => camera }))
vi.mock('./useGodTools', () => ({ useGodTools: () => god }))
vi.mock('../engine/hitTest', () => ({ pickCreatureAt: hit.pickCreatureAt, pickStructureAt: hit.pickStructureAt }))
vi.mock('../renderer/canvasUtils', () => ({
  getCanvasPoint: (_canvas: unknown, e: { clientX: number; clientY: number }) => ({ x: e.clientX, y: e.clientY }),
  getWorldPoint: (x: number, y: number) => ({ x, y }),
}))

import { useTerrariumInput } from './useTerrariumInput'
import { useUIStore } from '../store/useUIStore'
import { worldRef } from '../engine/worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'

function makeCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 600
  ;(canvas as any).setPointerCapture = vi.fn()
  ;(canvas as any).releasePointerCapture = vi.fn()
  return canvas
}

describe('useTerrariumInput', () => {
  let canvas: HTMLCanvasElement
  let ref: { current: HTMLCanvasElement | null }

  const pe = (over: Record<string, unknown> = {}) => ({
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    isPrimary: true,
    clientX: 100,
    clientY: 100,
    target: canvas,
    nativeEvent: { clientX: 100, clientY: 100 },
    ...over,
  }) as any

  beforeEach(() => {
    canvas = makeCanvas()
    ref = { current: canvas }
    worldRef.current = createMockWorld()
    useUIStore.setState({ activeTool: 'POINTER' })
    hit.pickCreatureAt.mockReset().mockReturnValue(null)
    god.handleSummon.mockReset().mockReturnValue(false)
    god.handleGodToolClick.mockReset()
    god.handleGrabStart.mockReset()
    camera.panCamera.mockReset()
    camera.zoomCamera.mockReset()
    camera.zoomByFactor.mockReset()
  })

  it('starts panning on empty space and pans by the pointer delta', () => {
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe()))
    expect(canvas.setPointerCapture).toHaveBeenCalledWith(1)

    act(() => result.current.handlePointerMove(pe({ clientX: 130, clientY: 120, nativeEvent: { clientX: 130, clientY: 120 } })))

    expect(camera.panCamera).toHaveBeenCalledWith(30, 20, 1)
    expect(worldRef.current.mouseX).toBe(130)

    act(() => result.current.handlePointerUp(pe()))

    expect(canvas.releasePointerCapture).toHaveBeenCalledWith(1)
  })

  it('routes a click on a creature to the active god tool', () => {
    useUIStore.setState({ activeTool: 'SMITE' })
    hit.pickCreatureAt.mockReturnValue(createMockCreature({ id: 'c1' }))
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe()))

    expect(worldRef.current.hoveredEntityId).toBe('c1')
    expect(god.handleGodToolClick).toHaveBeenCalledWith({ x: 100, y: 100 }, 'c1', 'SMITE', null)
  })

  it('routes a click on a structure to the god tool instead of panning', () => {
    useUIStore.setState({ activeTool: 'POINTER' })
    hit.pickCreatureAt.mockReturnValue(null)
    hit.pickStructureAt.mockReturnValue({ id: 's1' })
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe()))

    expect(god.handleGodToolClick).toHaveBeenCalledWith({ x: 100, y: 100 }, null, 'POINTER', 's1')
    expect(camera.panCamera).not.toHaveBeenCalled()
  })

  it('lets a pending summon take priority over the god tool', () => {
    god.handleSummon.mockReturnValue(true)
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe()))

    expect(god.handleSummon).toHaveBeenCalled()
    expect(god.handleGodToolClick).not.toHaveBeenCalled()
  })

  it('starts a grab on a creature with the GRAB tool', () => {
    useUIStore.setState({ activeTool: 'GRAB' })
    hit.pickCreatureAt.mockReturnValue(createMockCreature({ id: 'c1' }))
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe()))

    expect(god.handleGrabStart).toHaveBeenCalledWith('c1', expect.any(Function))
    expect(god.handleGodToolClick).not.toHaveBeenCalled()
  })

  it('does nothing on empty space with the GRAB tool', () => {
    useUIStore.setState({ activeTool: 'GRAB' })
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe()))

    expect(god.handleGrabStart).not.toHaveBeenCalled()
    expect(god.handleGodToolClick).not.toHaveBeenCalled()
  })

  it('zooms on wheel', () => {
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handleWheel({ deltaY: 120 } as any))

    expect(camera.zoomCamera).toHaveBeenCalledWith(120)
  })

  it('pinch-zooms and pans with the midpoint of two touches', () => {
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerDown(pe({ pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, nativeEvent: { clientX: 100, clientY: 100 } })))
    act(() => result.current.handlePointerDown(pe({ pointerId: 2, pointerType: 'touch', clientX: 200, clientY: 200, nativeEvent: { clientX: 200, clientY: 200 } })))

    act(() => result.current.handlePointerMove(pe({ pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 300, nativeEvent: { clientX: 300, clientY: 300 } })))

    expect(camera.zoomByFactor).toHaveBeenCalled()
    expect(camera.panCamera).toHaveBeenCalled()
  })

  it('drags an entity and releases it on pointer up', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'c1', x: 10, y: 10 })]
    worldRef.current.draggedEntityId = 'c1'
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerMove(pe({ clientX: 250, clientY: 350, nativeEvent: { clientX: 250, clientY: 350 } })))

    const dragged = worldRef.current.creatures[0]
    expect(dragged.x).toBe(250)
    expect(dragged.y).toBe(350)
    expect(dragged.z).toBe(100)

    act(() => result.current.handlePointerUp(pe()))

    expect(worldRef.current.draggedEntityId).toBeNull()
  })

  it('clears a dragged id whose creature no longer exists', () => {
    worldRef.current.draggedEntityId = 'gone'
    const { result } = renderHook(() => useTerrariumInput(ref))

    act(() => result.current.handlePointerMove(pe()))

    expect(worldRef.current.draggedEntityId).toBeNull()
  })
})
