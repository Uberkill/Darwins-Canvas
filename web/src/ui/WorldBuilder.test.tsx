import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const painter = vi.hoisted(() => ({
  canvasRef: { current: null as HTMLCanvasElement | null },
  cursorRef: { current: null as HTMLDivElement | null },
  isDirty: false,
  isGenerating: false,
  generateProcedural: vi.fn(),
  cancelGeneration: vi.fn(),
  commitTerrain: vi.fn(() => true),
  isDirtyRef: { current: false },
  handlers: {},
}))

vi.mock('../hooks/useTerrainPainter', () => ({
  useTerrainPainter: () => painter,
}))

vi.mock('../engine/worldRef', () => ({
  worldRef: {
    current: {
      worldWidth: 1000,
      worldHeight: 500,
      mapSizeMultiplier: 1,
    },
  },
}))

import { WorldBuilderTab } from './WorldBuilder'
import { worldRef } from '../engine/worldRef'
import { useRewardsStore } from '../features/rewards/useRewardsStore'

function renderBuilder(over: Partial<{ isVisible: boolean; closePanel: () => void; onSwitchToCreature: () => void }> = {}) {
  const props = {
    isVisible: true,
    closePanel: vi.fn(),
    onSwitchToCreature: vi.fn(),
    ...over,
  }
  render(<WorldBuilderTab {...props} />)
  return props
}

describe('WorldBuilderTab', () => {
  beforeEach(() => {
    painter.isDirty = false
    painter.isGenerating = false
    painter.isDirtyRef.current = false
    painter.commitTerrain.mockReset().mockReturnValue(true)
    painter.generateProcedural.mockReset()
    painter.cancelGeneration.mockReset()
    worldRef.current.worldWidth = 1000
    worldRef.current.worldHeight = 500
    useRewardsStore.setState({ unlocks: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('switches the active terrain brush', () => {
    renderBuilder()
    const grass = screen.getByRole('button', { name: /Grass/ })
    const water = screen.getByRole('button', { name: /Water/ })
    expect(grass).toHaveClass('active')

    fireEvent.click(water)

    expect(water).toHaveClass('active')
    expect(grass).not.toHaveClass('active')

    fireEvent.click(screen.getByRole('button', { name: /Thicket/ }))
    expect(screen.getByRole('button', { name: /Thicket/ })).toHaveClass('active')
  })

  it('updates the brush size from the slider', () => {
    renderBuilder()
    const slider = screen.getByLabelText('Brush size')

    fireEvent.change(slider, { target: { value: '5' } })

    expect(slider).toHaveValue('5')
    expect(screen.getByText('5')).toBeInTheDocument()
  })

  it('extends the brush range with the Cartographer research', () => {
    renderBuilder()
    expect(screen.getByLabelText('Brush size')).toHaveAttribute('max', '8')
  })

  it('reaches size 12 when Cartographer is researched', () => {
    useRewardsStore.setState({ unlocks: ['research:cartographer'] })
    renderBuilder()
    expect(screen.getByLabelText('Brush size')).toHaveAttribute('max', '12')
  })

  it('generates the selected map type', () => {
    renderBuilder()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'archipelago' } })
    fireEvent.click(screen.getByRole('button', { name: /Generate/ }))

    expect(painter.generateProcedural).toHaveBeenCalledWith('archipelago')
  })

  it('shows the forging overlay and cancels while generating', () => {
    painter.isGenerating = true
    renderBuilder()

    expect(screen.getByText('Forging Terrain...')).toBeInTheDocument()
    expect(screen.getByRole('combobox')).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Cancel/ }))

    expect(painter.cancelGeneration).toHaveBeenCalled()
  })

  it('applies changes and hides the confirmation after 2.5s', () => {
    vi.useFakeTimers()
    painter.isDirty = true
    renderBuilder()

    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Apply Changes/ }))

    expect(painter.commitTerrain).toHaveBeenCalled()
    expect(screen.getByText('Applied!')).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(2500))

    expect(screen.queryByText('Applied!')).not.toBeInTheDocument()
  })

  it('keeps Apply disabled while the draft is clean', () => {
    renderBuilder()

    expect(screen.getByRole('button', { name: /Apply Changes/ })).toBeDisabled()
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()
  })

  it('commits dirty terrain before closing', () => {
    painter.isDirtyRef.current = true
    const props = renderBuilder()

    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))

    expect(painter.commitTerrain).toHaveBeenCalled()
    expect(props.closePanel).toHaveBeenCalled()
  })

  it('closes without committing when the draft is clean', () => {
    const props = renderBuilder()

    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))

    expect(painter.commitTerrain).not.toHaveBeenCalled()
    expect(props.closePanel).toHaveBeenCalled()
  })

  it('switches back to the creature lab', () => {
    const props = renderBuilder()

    fireEvent.click(screen.getByRole('button', { name: /Creature Lab/ }))

    expect(props.onSwitchToCreature).toHaveBeenCalled()
  })

  it('is hidden when not visible', () => {
    renderBuilder({ isVisible: false })

    expect(document.querySelector('.world-builder-layout')).toHaveStyle({ display: 'none' })
  })

  it('re-reads the world dimensions on resize while visible', () => {
    renderBuilder()
    const canvasArea = document.querySelector('.col-canvas') as HTMLElement
    expect(canvasArea.style.aspectRatio).toBe('2 / 1')

    act(() => {
      worldRef.current.worldWidth = 2000
      window.dispatchEvent(new Event('resize'))
    })

    expect(canvasArea.style.aspectRatio).toBe('4 / 1')
  })
})
