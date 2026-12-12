import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { CreationSettings } from './CreationSettings'

function makeDrawing(decals: Array<{ type?: string }>, isEmpty = false) {
  return { decals, isEmpty } as any
}

function renderSettings(overrides: Record<string, unknown> = {}) {
  const props = {
    isOpen: true,
    brushSize: 4,
    setBrushSize: vi.fn(),
    brushColor: '#000',
    setBrushColor: vi.fn(),
    size: 'MEDIUM' as const,
    setSize: vi.fn(),
    movement: 'CRAWLER' as const,
    setMovement: vi.fn(),
    diet: 'HERBIVORE' as const,
    setDiet: vi.fn(),
    drawing: makeDrawing([{ type: 'EYE' }, { type: 'MOUTH' }]),
    handleRelease: vi.fn(),
    isBaking: false,
    ...overrides,
  }
  return { props, ...render(<CreationSettings {...props} />) }
}

describe('CreationSettings', () => {
  it('shows and hides the live stats preview', () => {
    renderSettings()

    fireEvent.click(screen.getByRole('button', { name: /Live Stats Preview/ }))

    for (const label of ['Speed', 'Damage', 'Bravery', 'Sight Range', 'Efficiency']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('button', { name: /Live Stats Preview/ }))
    expect(screen.queryByText('Speed')).not.toBeInTheDocument()
  })

  it('guides towards eyes and a mouth without gating release', () => {
    const { rerender, props } = renderSettings({ drawing: makeDrawing([]) })
    expect(screen.getByText(/No eyes/)).toBeInTheDocument()

    rerender(<CreationSettings {...props} drawing={makeDrawing([{ type: 'EYE' }])} />)
    expect(screen.getByText(/No mouth/)).toBeInTheDocument()

    rerender(<CreationSettings {...props} drawing={makeDrawing([{ type: 'EYE' }, { type: 'MOUTH' }])} />)
    expect(screen.queryByText(/No eyes/)).not.toBeInTheDocument()
    expect(screen.queryByText(/No mouth/)).not.toBeInTheDocument()
  })

  it('nudges instead of releasing while empty, baking or over budget', () => {
    const { rerender, props } = renderSettings({ drawing: makeDrawing([], true) })
    const empty = screen.getByRole('button', { name: 'Draw Something First' })
    expect(empty).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(empty)
    expect(props.handleRelease).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Draw your creature first.')

    rerender(<CreationSettings {...props} isBaking drawing={makeDrawing([{}])} />)
    expect(screen.getByRole('button', { name: 'Baking...' })).toHaveAttribute('aria-disabled', 'true')

    rerender(<CreationSettings {...props} drawing={makeDrawing(Array.from({ length: 11 }, () => ({})))} />)
    expect(screen.getByRole('button', { name: 'Over DNA Budget!' })).toHaveAttribute('aria-disabled', 'true')

    rerender(<CreationSettings {...props} drawing={makeDrawing([{}])} />)
    const release = screen.getByRole('button', { name: 'Release Creature' })
    expect(release).toHaveAttribute('aria-disabled', 'false')
    fireEvent.click(release)
    expect(props.handleRelease).toHaveBeenCalled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
