import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ColorPalette } from './ColorPalette'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { useUIStore } from '../store/useUIStore'

describe('ColorPalette', () => {
  beforeEach(() => {
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [] })
  })

  it('shows all base colours and the locked reward colours', () => {
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={vi.fn()} isOpen={false} />)
    expect(screen.getByRole('button', { name: 'Colour: Brown' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Locked colour: Coral/ })).toBeTruthy()
  })

  it('explains why an unaffordable locked colour cannot be used', () => {
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={vi.fn()} isOpen={false} />)

    // `disabled` used to swallow this tap silently - on touch there is no title tooltip.
    fireEvent.click(screen.getByRole('button', { name: /Locked colour: Coral/ }))

    expect(screen.getByRole('status')).toHaveTextContent('Coral costs 50 RP - you have 0.')
  })

  it('does not show the notice for an affordable colour (it asks to confirm instead)', () => {
    useRewardsStore.setState({ points: 100, spent: 0, unlocks: [] })
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={vi.fn()} isOpen={false} />)

    fireEvent.click(screen.getByRole('button', { name: /Locked colour: Coral/ }))

    expect(screen.queryByRole('status')).toBeNull()
  })

  it('reports a picked base colour', () => {
    const onColorChange = vi.fn()
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={onColorChange} isOpen={false} />)

    fireEvent.click(screen.getByRole('button', { name: 'Colour: Pink' }))

    expect(onColorChange).toHaveBeenCalledWith('#FF6B9E')
  })

  it('lets an unlocked reward colour be picked', () => {
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: ['color-coral'] })
    const onColorChange = vi.fn()
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={onColorChange} isOpen={false} />)

    fireEvent.click(screen.getByRole('button', { name: 'Colour: Coral' }))

    expect(onColorChange).toHaveBeenCalledWith('#FF8A65')
  })

  it('keeps the latest notice when a locked colour is tapped repeatedly', () => {
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={vi.fn()} isOpen={false} />)
    const coral = screen.getByRole('button', { name: /Locked colour: Coral/ })

    fireEvent.click(coral)
    fireEvent.click(coral)

    expect(screen.getByRole('status')).toHaveTextContent('Coral costs 50 RP')
  })

  it('asks to confirm an affordable unlock and purchases it', () => {
    const purchase = vi.fn()
    useRewardsStore.setState({ points: 100, spent: 0, unlocks: [], purchase })
    useUIStore.setState({ confirmDialog: null })
    render(<ColorPalette selectedColor="#4A3B32" onColorChange={vi.fn()} isOpen={false} />)

    fireEvent.click(screen.getByRole('button', { name: /Locked colour: Coral/ }))
    const dialog = useUIStore.getState().confirmDialog!
    expect(dialog.message).toMatch(/Unlock the Coral colour for 50 RP/)
    dialog.onConfirm()

    expect(purchase).toHaveBeenCalledWith('color-coral', 50)
    useUIStore.setState({ confirmDialog: null })
  })
})
