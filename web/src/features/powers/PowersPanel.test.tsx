import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PowersPanel } from './PowersPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'
import { useSettingsStore } from '../../store/useSettingsStore'

describe('PowersPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.powers = []
    worldRef.current.devotion = { faith: 0, fear: 0 }
    useSettingsStore.setState({ simpleWords: false })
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

  it('brings rain as a divine act', () => {
    worldRef.current.devotion = { faith: 10, fear: 0 }
    worldRef.current.weather = 'CLEAR'
    render(<PowersPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Bring rain - 8 faith' }))

    expect(worldRef.current.weather).toBe('RAIN')
    expect(worldRef.current.scratchpad.rainUntil).toBeGreaterThan(worldRef.current.totalTime)
    expect(worldRef.current.devotion.faith).toBe(2)
  })

  it('strikes a meteor as a divine act', () => {
    worldRef.current.devotion = { faith: 0, fear: 20 }
    render(<PowersPanel />)

    fireEvent.click(screen.getByRole('button', { name: 'Strike a meteor - 15 fear' }))

    expect(worldRef.current.devotion.fear).toBe(5)
    expect(worldRef.current.visualEffects?.some((effect) => effect.type === 'LIGHTNING')).toBe(true)
  })

  it('greys out acts the pool cannot pay for', () => {
    render(<PowersPanel />)

    expect(screen.getByRole('button', { name: 'Bring rain - 8 faith' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Strike a meteor - 15 fear' })).toBeDisabled()
  })

  it('speaks plainly when Simple Words is on', () => {
    useSettingsStore.setState({ simpleWords: true })
    render(<PowersPanel />)

    expect(screen.getByText('Faith - Kindness')).toBeInTheDocument()
    expect(screen.getByText('Your Blessing heals 50% more.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make rain - 8 faith' })).toBeInTheDocument()
  })
})
