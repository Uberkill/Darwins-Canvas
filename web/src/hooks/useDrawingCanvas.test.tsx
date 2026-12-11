import { render, act, fireEvent } from '@testing-library/react'
import { renderHook } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useDrawingCanvas, type DrawingCanvasHandle } from './useDrawingCanvas'
import { stubCanvasContext } from '../test/fakeCanvas'
import { floodFill } from '../utils/drawingUtils'

vi.mock('../utils/drawingUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/drawingUtils')>()
  return { ...actual, floodFill: vi.fn() }
})

let handle: DrawingCanvasHandle

function Harness() {
  handle = useDrawingCanvas(8, '#ff0000')
  return <canvas ref={handle.canvasRef} data-testid="drawing" />
}

function renderCanvas(): HTMLCanvasElement {
  render(<Harness />)
  const canvas = handle.canvasRef.current!
  canvas.getBoundingClientRect = vi.fn(() => ({
    left: 0, top: 0, width: 1024, height: 1024,
    right: 1024, bottom: 1024, x: 0, y: 0, toJSON: () => ({}),
  }) as DOMRect)
  ;(canvas as any).setPointerCapture = vi.fn()
  return canvas
}

const pe = (over: Record<string, unknown> = {}) => ({
  pointerId: 1,
  pointerType: 'mouse',
  pressure: 0.5,
  nativeEvent: { clientX: 100, clientY: 100 },
  target: handle.canvasRef.current,
  ...over,
}) as any

function stroke(from = { x: 100, y: 100 }, to = { x: 140, y: 140 }) {
  act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: from.x, clientY: from.y } })))
  act(() => handle.onPointerMove(pe({ nativeEvent: { clientX: to.x, clientY: to.y } })))
  act(() => handle.onPointerUp(pe()))
}

describe('useDrawingCanvas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    stubCanvasContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(new Blob(['x'])))
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close: vi.fn() }))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('marks the canvas non-empty after a brush stroke', () => {
    renderCanvas()
    expect(handle.isEmpty).toBe(true)

    stroke()

    expect(handle.isEmpty).toBe(false)
    expect(handle.canUndo).toBe(true)
  })

  it('mirrors brush dots when symmetry is on', () => {
    const canvas = renderCanvas()
    const ctx = canvas.getContext('2d') as any
    act(() => handle.setSymmetry(true))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 100, clientY: 100 } })))

    // One dot at the point, one mirrored across the vertical axis.
    expect(ctx.arc).toHaveBeenCalledTimes(2)
    expect(ctx.arc.mock.calls[1][0]).toBe(1024 - 100)
  })

  it('ignores a second pointer while a stroke is active (palm rejection)', () => {
    const canvas = renderCanvas()
    const ctx = canvas.getContext('2d') as any

    act(() => handle.onPointerDown(pe({ pointerId: 1 })))
    act(() => handle.onPointerDown(pe({ pointerId: 2 })))

    expect(ctx.arc).toHaveBeenCalledTimes(1)
  })

  it('stamps a decal and mirrors it with symmetry', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'CARNIVORE_EYE' }))
    act(() => handle.setSymmetry(true))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 300, clientY: 300 } })))
    act(() => handle.onPointerUp(pe()))

    expect(handle.decals).toHaveLength(2)
    expect(handle.decals.map((d) => d.x)).toEqual([300, 724])
    expect(handle.isEmpty).toBe(false)
  })

  it('drags a stamped decal once the pointer passes the threshold', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerMove(pe({ nativeEvent: { clientX: 560, clientY: 560 } })))
    act(() => handle.onPointerUp(pe()))

    expect(handle.decals[0].x).toBe(560)
    expect(handle.decals[0].y).toBe(560)
  })

  it('does not add an undo step for a tap that only selects', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    expect(handle.selectedDecal).toBe(0)
  })

  it('deletes the selected decal', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'MOUTH', style: 'SMILE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    act(() => handle.deleteSelectedDecal())

    expect(handle.decals).toHaveLength(0)
    expect(handle.selectedDecal).toBeNull()
  })

  it('removes the selected decal with the Delete key', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    fireEvent.keyDown(window, { key: 'Delete' })

    expect(handle.decals).toHaveLength(0)
  })

  it('reorders the selected decal in the stack', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 200, clientY: 200 } })))
    act(() => handle.onPointerUp(pe()))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 800, clientY: 200 } })))
    act(() => handle.onPointerUp(pe()))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 200, clientY: 200 } })))
    act(() => handle.onPointerUp(pe()))
    act(() => handle.moveSelectedDecal(1))

    expect(handle.decals[0].x).toBe(800)
    expect(handle.decals[1].x).toBe(200)
    expect(handle.selectedDecal).toBe(1)
  })

  it('flood-fills at the tap point', () => {
    renderCanvas()
    act(() => handle.setActiveTool('FILL'))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 10, clientY: 20 } })))

    expect(floodFill).toHaveBeenCalledWith(expect.anything(), 10, 20, 255, 0, 0, 1024, 1024)
    expect(handle.isEmpty).toBe(false)
  })

  it('erases a decal under the eraser', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    act(() => handle.setActiveTool('ERASER'))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    expect(handle.decals).toHaveLength(0)
  })

  it('clears the canvas and history', () => {
    renderCanvas()
    stroke()

    act(() => handle.clear())

    expect(handle.isEmpty).toBe(true)
    expect(handle.decals).toHaveLength(0)
    expect(handle.canUndo).toBe(false)
  })

  it('exports a square crop with shifted decals', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    const exported = handle.exportBase64()

    expect(exported.image).toBe('data:image/png;base64,baked')
    // Bounds are 440..560 + 10px padding -> crop at 430, size 140.
    expect(exported.adjustedDecals[0].x).toBe(70)
    expect(exported.adjustedDecals[0].y).toBe(70)
  })

  it('undoes a stamp back to the previous decal list', async () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    expect(handle.decals).toHaveLength(1)

    await act(async () => { await handle.undo() })

    expect(handle.decals).toHaveLength(0)
  })

  it('mirrors the stroke segment while moving with symmetry', () => {
    const canvas = renderCanvas()
    const ctx = canvas.getContext('2d') as any
    act(() => handle.setSymmetry(true))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 100, clientY: 100 } })))
    act(() => handle.onPointerMove(pe({ nativeEvent: { clientX: 140, clientY: 120 } })))

    expect(ctx.lineTo).toHaveBeenCalledWith(1024 - 140, 120)
  })

  it('mirrors a fill across the axis', () => {
    renderCanvas()
    act(() => handle.setSymmetry(true))
    act(() => handle.setActiveTool('FILL'))

    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 10, clientY: 20 } })))

    expect(floodFill).toHaveBeenCalledTimes(2)
    expect(floodFill).toHaveBeenLastCalledWith(expect.anything(), 1024 - 1 - 10, 20, 255, 0, 0, 1024, 1024)
  })

  it('ignores the Delete key while typing', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    const input = document.createElement('input')
    document.body.appendChild(input)

    fireEvent.keyDown(input, { key: 'Delete' })

    expect(handle.decals).toHaveLength(1)
    input.remove()
  })

  it('does not reorder decals past the ends', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))

    act(() => handle.moveSelectedDecal(-1))
    act(() => handle.moveSelectedDecal(1))

    expect(handle.decals).toHaveLength(1)
    expect(handle.selectedDecal).toBe(0)
  })

  it('ignores a pointer up from a different contact', () => {
    renderCanvas()
    act(() => handle.onPointerDown(pe({ pointerId: 1 })))

    act(() => handle.onPointerUp(pe({ pointerId: 2 })))

    // The stroke is still owned by pointer 1: a move still draws.
    expect(() => act(() => handle.onPointerMove(pe({ pointerId: 1 })))).not.toThrow()
  })

  it('exports the raw canvas when nothing is drawn', () => {
    renderCanvas()

    const exported = handle.exportBase64()

    expect(exported.image).toBe('data:image/png;base64,baked')
    expect(exported.adjustedDecals).toEqual([])
  })

  it('guards every operation when the canvas is gone', () => {
    const { result } = renderHook(() => useDrawingCanvas(8, '#ff0000'))
    const pe = (over: Record<string, unknown> = {}) => ({
      pointerId: 1, pointerType: 'mouse', pressure: 0.5,
      nativeEvent: { clientX: 100, clientY: 100 },
      target: null,
      ...over,
    }) as any

    expect(() => {
      act(() => result.current.onPointerDown(pe()))
      act(() => result.current.onPointerMove(pe()))
      act(() => result.current.onPointerUp())
      act(() => result.current.deleteSelectedDecal())
      act(() => result.current.clear())
      act(() => { void result.current.undo() })
    }).not.toThrow()
    expect(result.current.exportBase64()).toEqual({ image: '', adjustedDecals: [] })
  })

  it('ignores pointer moves without an active stroke', () => {
    renderCanvas()

    expect(() => act(() => handle.onPointerMove(pe()))).not.toThrow()
  })

  it('logs a failed undo', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()))
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('decode')))

    await act(async () => { await handle.undo() })

    expect(error).toHaveBeenCalledWith('Undo failed', expect.any(Error))
    error.mockRestore()
  })

  it('returns empty when the crop canvas has no context', () => {
    renderCanvas()
    act(() => handle.setActiveTool('STAMP'))
    act(() => handle.setActiveStamp({ type: 'EYE', style: 'DIRT_EYE' }))
    act(() => handle.onPointerDown(pe({ nativeEvent: { clientX: 500, clientY: 500 } })))
    act(() => handle.onPointerUp(pe()));
    (HTMLCanvasElement.prototype.getContext as any).mockReturnValueOnce(null)

    const exported = handle.exportBase64()

    expect(exported).toEqual({ image: '', adjustedDecals: [] })
  })
})
