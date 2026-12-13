import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PowersPanel } from './PowersPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'

describe('PowersPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.powers = []
    worldRef.current.devotion = { faith: 0, fear: 0 }
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('renders both branches and the devotion pool', () => {
    render(<PowersPanel />)

    expect(screen.getByLabelText('Faith 0, Fear 0')).toBeInTheDocument()
    expect(screen.getByText('Kind Hands')).toBeInTheDocument()
    expect(screen.getByText('War Drums')).toBeInTheDocument()
    expect(screen.getByText('Divine Harvest')).toBeInTheDocument()
    expect(screen.getByText('Requires Kind Hands')).toBeInTheDocument()
  })

  it('buys a power it can afford', () => {
    worldRef.current.devotion = { faith: 30, fear: 0 }
    render(<PowersPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Buy - 25 faith' }))

    expect(worldRef.current.powers).toEqual(['kind-hands'])
    expect(worldRef.current.devotion.faith).toBe(5)
    expect(screen.getByText('Unlocked')).toBeInTheDocument()
  })
})
