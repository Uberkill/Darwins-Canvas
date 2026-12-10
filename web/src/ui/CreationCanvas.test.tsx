import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CreationCanvas } from './CreationCanvas'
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
})
