import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ColorPalette } from './ColorPalette'
import { useRewardsStore } from '../features/rewards/useRewardsStore'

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
})
