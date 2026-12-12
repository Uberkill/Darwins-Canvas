import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { CreationTools } from './CreationTools'
import type { DrawingCanvasHandle } from '../hooks/useDrawingCanvas'
import { DECAL_STATS } from '../constants'
import { useRewardsStore } from '../features/rewards/useRewardsStore'

function makeDrawing(over: Partial<DrawingCanvasHandle> = {}): DrawingCanvasHandle {
  return {
    canvasRef: { current: null },
    isEmpty: true,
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
    ...over,
  }
}

function renderTools(drawing = makeDrawing(), setActiveTab = vi.fn()) {
  render(<CreationTools drawing={drawing} activeTab="CREATURE" setActiveTab={setActiveTab} />)
  return { drawing, setActiveTab }
}

describe('CreationTools', () => {
  it('switches to the world tab', () => {
    const { setActiveTab } = renderTools()

    fireEvent.click(screen.getByRole('button', { name: /World Sandbox/ }))

    expect(setActiveTab).toHaveBeenCalledWith('WORLD')
  })

  it('selects the brush and fill tools', () => {
    const { drawing } = renderTools()

    fireEvent.click(screen.getByRole('button', { name: /Draw/ }))
    expect(drawing.setActiveTool).toHaveBeenCalledWith('BRUSH')

    fireEvent.click(screen.getByRole('button', { name: /Fill/ }))
    expect(drawing.setActiveTool).toHaveBeenCalledWith('FILL')
  })

  it('clears the armed stamp when erasing', () => {
    const { drawing } = renderTools(makeDrawing({ activeStamp: { type: 'EYE', style: 'CARNIVORE_EYE' } }))

    fireEvent.click(screen.getByRole('button', { name: /Erase/ }))

    expect(drawing.setActiveTool).toHaveBeenCalledWith('ERASER')
    expect(drawing.setActiveStamp).toHaveBeenCalledWith(null)
  })

  it('toggles symmetry', () => {
    const { drawing } = renderTools()

    fireEvent.click(screen.getByRole('button', { name: /Mirror/ }))

    expect(drawing.setSymmetry).toHaveBeenCalledWith(true)
  })

  it('opens and closes the eye flyout with details for the previewed style', () => {
    renderTools()
    const eyes = screen.getByRole('button', { name: /Eyes/ })

    fireEvent.click(eyes)
    expect(eyes).toHaveAttribute('aria-expanded', 'true')

    const info = DECAL_STATS['CARNIVORE_EYE']
    expect(screen.getByText('Carnivore Eye')).toBeInTheDocument()
    expect(screen.getByText('1 DNA')).toBeInTheDocument()
    expect(screen.getByText(info.desc)).toBeInTheDocument()
    expect(screen.getByText(/\+15% Sight/)).toBeInTheDocument()

    fireEvent.click(eyes)
    expect(screen.queryByText(info.desc)).not.toBeInTheDocument()
  })

  it('arms a stamp when a style is clicked with a mouse', () => {
    const { drawing } = renderTools()
    fireEvent.click(screen.getByRole('button', { name: /Eyes/ }))

    fireEvent.click(screen.getByRole('button', { name: /^Herbivore Eye/ }))

    expect(drawing.setActiveTool).toHaveBeenCalledWith('STAMP')
    expect(drawing.setActiveStamp).toHaveBeenCalledWith({ type: 'EYE', style: 'HERBIVORE_EYE' })
    expect(screen.queryByRole('button', { name: /^Herbivore Eye/ })).not.toBeInTheDocument()
  })

  it('previews on the first touch tap and arms on the second', () => {
    const { drawing } = renderTools()
    fireEvent.click(screen.getByRole('button', { name: /Eyes/ }))
    const item = screen.getByRole('button', { name: /^Insect Eye/ })

    fireEvent.pointerDown(item, { pointerType: 'touch' })
    fireEvent.click(item)

    expect(drawing.setActiveStamp).not.toHaveBeenCalled()
    expect(screen.getByText('Insect Eye')).toBeInTheDocument()

    fireEvent.pointerDown(item, { pointerType: 'touch' })
    fireEvent.click(item)

    expect(drawing.setActiveStamp).toHaveBeenCalledWith({ type: 'EYE', style: 'INSECT_EYE' })
  })

  it('shows the armed stamp and can cancel it', () => {
    const { drawing } = renderTools(makeDrawing({ activeStamp: { type: 'EYE', style: 'CARNIVORE_EYE' } }))

    expect(screen.getByText('Carnivore Eye')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel part stamp' }))

    expect(drawing.setActiveStamp).toHaveBeenCalledWith(null)
    expect(drawing.setActiveTool).toHaveBeenCalledWith('BRUSH')
  })

  it('lists mouth styles in their own flyout', () => {
    renderTools()

    fireEvent.click(screen.getByRole('button', { name: /Mouths/ }))

    expect(screen.getByRole('button', { name: /^Carnivore Jaw/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Baleen/ })).toBeInTheDocument()
  })

  it('undoes, clears and disables undo when there is no history', () => {
    const { drawing } = renderTools()
    const undo = screen.getByRole('button', { name: /Undo/ })
    expect(undo).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Clear/ }))
    expect(drawing.clear).toHaveBeenCalled()
  })

  it('calls undo when history exists', () => {
    const drawing = makeDrawing({ canUndo: true })
    renderTools(drawing)

    fireEvent.click(screen.getByRole('button', { name: /Undo/ }))

    expect(drawing.undo).toHaveBeenCalled()
  })

  it('hides researched decals until they are unlocked', () => {
    useRewardsStore.setState({ unlocks: [] })
    const { unmount } = render(
      <CreationTools drawing={makeDrawing()} activeTab="CREATURE" setActiveTab={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Eyes/ }))
    expect(screen.queryByRole('button', { name: /^Thermal Eye/ })).not.toBeInTheDocument()
    unmount()

    useRewardsStore.setState({ unlocks: ['research:thermal-eye', 'research:tusk-jaw'] })
    renderTools()
    fireEvent.click(screen.getByRole('button', { name: /Eyes/ }))
    expect(screen.getByRole('button', { name: /^Thermal Eye/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Mouths/ }))
    expect(screen.getByRole('button', { name: /^Tusk Jaw/ })).toBeInTheDocument()

    useRewardsStore.setState({ unlocks: [] })
  })
})
