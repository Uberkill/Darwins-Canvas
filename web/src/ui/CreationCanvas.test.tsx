import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CreationCanvas } from './CreationCanvas'
import { stubCanvasContext } from '../test/fakeCanvas'
import type { useDrawingCanvas } from '../hooks/useDrawingCanvas'
import type { Decal } from '../types'

type Drawing = ReturnType<typeof useDrawingCanvas>

function makeDrawing(overrides: Partial<Drawing> = {}): Drawing {
  return {
    canvasRef: { current: null },
    isEmpty: false,
    activeTool: 'BRUSH',
    setActiveTool: vi.fn(),
    activeStamp: null,
    setActiveStamp: vi.fn(),
    symmetry: false,
    setSymmetry: vi.fn(),
    selectedDecal: null,
    deleteSelectedDecal: vi.fn(),
    moveSelectedDecal: vi.fn(),
    exportBase64: vi.fn(),
    clear: vi.fn(),
    undo: vi.fn(),
    canUndo: false,
    onPointerDown: vi.fn(),
    onPointerMove: vi.fn(),
    onPointerUp: vi.fn(),
    decals: [],
    ...overrides,
  } as Drawing
}

const decal = (x: number): Decal => ({ type: 'EYE', style: 'CARNIVORE_EYE', x, y: 100, scale: 120, rotation: 0 })

const baseProps = {
  setName: vi.fn(),
  uiScale: 1,
  brushSize: 10,
  brushColor: '#4A3B32',
  closePanel: vi.fn(),
}

describe('CreationCanvas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the name field, helper text and close button', () => {
    render(<CreationCanvas name="Bob" drawing={makeDrawing()} {...baseProps} />)

    expect(screen.getByLabelText('Creature Name')).toHaveValue('Bob')
    expect(screen.getByText(/Draw your creature facing right/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close Creation Modal' })).toBeInTheDocument()
    expect(screen.getByLabelText('Drawing space')).toBeInTheDocument()
  })

  it('randomizes the name from the dice button', () => {
    render(<CreationCanvas name="" drawing={makeDrawing()} {...baseProps} />)

    fireEvent.click(screen.getByRole('button', { name: 'Randomize Name' }))

    expect(baseProps.setName).toHaveBeenCalledWith(expect.any(String))
  })

  it('renders one image per decal', () => {
    const drawing = makeDrawing({ decals: [decal(100), decal(300)] })
    render(<CreationCanvas name="" drawing={drawing} {...baseProps} />)

    expect(document.querySelectorAll('[data-decal-index]')).toHaveLength(2)
  })

  it('offers layer and delete controls for the selected decal', () => {
    const drawing = makeDrawing({ decals: [decal(100), decal(200), decal(300)], selectedDecal: 1 })
    render(<CreationCanvas name="" drawing={drawing} {...baseProps} />)

    expect(document.querySelector('.decal-selection')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Bring part forward' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send part backward' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected part' }))

    expect(drawing.moveSelectedDecal).toHaveBeenCalledWith(1)
    expect(drawing.moveSelectedDecal).toHaveBeenCalledWith(-1)
    expect(drawing.deleteSelectedDecal).toHaveBeenCalled()
  })

  it('shows the symmetry guide only when mirror is on', () => {
    const { rerender } = render(<CreationCanvas name="" drawing={makeDrawing()} {...baseProps} />)
    expect(document.querySelector('.symmetry-guide')).toBeNull()

    rerender(<CreationCanvas name="" drawing={makeDrawing({ symmetry: true })} {...baseProps} />)
    expect(document.querySelector('.symmetry-guide')).not.toBeNull()
  })

  it('ghosts the armed stamp under the mouse cursor', () => {
    const drawing = makeDrawing({
      activeTool: 'STAMP',
      activeStamp: { type: 'EYE', style: 'CARNIVORE_EYE' },
    })
    render(<CreationCanvas name="" drawing={drawing} {...baseProps} />)
    const square = document.querySelector('.canvas-square')!

    fireEvent.pointerEnter(square, { pointerType: 'mouse' })
    fireEvent.pointerMove(square, { pointerType: 'mouse', clientX: 120, clientY: 80 })

    expect(document.querySelector('.stamp-ghost')).not.toBeNull()
  })

  it('closes the panel from the close button', () => {
    render(<CreationCanvas name="" drawing={makeDrawing()} {...baseProps} />)

    fireEvent.click(screen.getByRole('button', { name: 'Close Creation Modal' }))

    expect(baseProps.closePanel).toHaveBeenCalled()
  })

  it('updates the name field', () => {
    render(<CreationCanvas name="Bob" drawing={makeDrawing()} {...baseProps} />)

    fireEvent.change(screen.getByLabelText('Creature Name'), { target: { value: 'Bobbo' } })

    expect(baseProps.setName).toHaveBeenCalledWith('Bobbo')
  })

  const brushCursor = () =>
    [...document.querySelectorAll<HTMLElement>('.canvas-square div')].find((el) => el.style.borderRadius === '50%')

  it('shows the brush cursor on a mouse move and hides it on leave', () => {
    const drawing = makeDrawing()
    render(<CreationCanvas name="" drawing={drawing} {...baseProps} />)
    const square = document.querySelector('.canvas-square')!

    fireEvent.pointerMove(square, { pointerType: 'mouse', clientX: 10, clientY: 10 })

    expect(brushCursor()?.style.backgroundColor).toBe('rgb(74, 59, 50)')

    fireEvent.pointerLeave(square)

    expect(brushCursor()).toBeUndefined()
    expect(drawing.onPointerUp).toHaveBeenCalled()
  })

  it('shows a distinct eraser cursor', () => {
    render(<CreationCanvas name="" drawing={makeDrawing({ activeTool: 'ERASER' })} {...baseProps} />)

    fireEvent.pointerMove(document.querySelector('.canvas-square')!, { pointerType: 'mouse', clientX: 1, clientY: 1 })

    expect(brushCursor()?.style.border).toContain('3px')
  })

  it('shows the fill bucket cursor', () => {
    render(<CreationCanvas name="" drawing={makeDrawing({ activeTool: 'FILL' })} {...baseProps} />)

    fireEvent.pointerMove(document.querySelector('.canvas-square')!, { pointerType: 'mouse', clientX: 1, clientY: 1 })

    expect(document.querySelector('.canvas-square svg.lucide-paint-bucket')).not.toBeNull()
  })

  it('hides the cursor for touch input', () => {
    render(<CreationCanvas name="" drawing={makeDrawing()} {...baseProps} />)
    const square = document.querySelector('.canvas-square')!

    fireEvent.pointerEnter(square, { pointerType: 'mouse' })
    fireEvent.pointerMove(square, { pointerType: 'touch', clientX: 1, clientY: 1 })

    expect(brushCursor()).toBeUndefined()
  })

  it('stops pointer propagation on the decal edit buttons', () => {
    const drawing = makeDrawing({ decals: [decal(100), decal(200), decal(300)], selectedDecal: 1 })
    render(<CreationCanvas name="" drawing={drawing} {...baseProps} />)

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Bring part forward' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Send part backward' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Remove selected part' }))

    // The square's drawing handler must not see the button presses.
    expect(drawing.onPointerDown).not.toHaveBeenCalled()
  })

  it('previews the stats from the drawn ink when a stroke ends', () => {
    render(<CreationCanvas name="" drawing={makeDrawing()} {...baseProps} />)
    const ctx = stubCanvasContext() as any
    ctx.getImageData.mockReturnValue({ data: new Uint8ClampedArray(300 * 150 * 4).fill(255) })

    fireEvent.pointerUp(document.querySelector('.canvas-square')!)

    // Full coverage in a 2:1 box: health x3.33, speed x0.67, metabolism x1.5.
    expect(screen.getByText('HP 233%')).toBeInTheDocument()
    expect(screen.getByText('SPD -33%')).toBeInTheDocument()
    expect(screen.getByText('MET 50%')).toBeInTheDocument()
  })
})
