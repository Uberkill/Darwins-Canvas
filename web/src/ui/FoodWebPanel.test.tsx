import { render, screen, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FoodWebPanel } from './FoodWebPanel'
import { worldRef } from '../engine/worldRef'
import { createMockCreature, createMockPlant, createMockWorld } from '../test/factories'

describe('FoodWebPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('shows an empty state without creatures', () => {
    render(<FoodWebPanel />)
    expect(screen.getByText(/No creatures yet/)).toBeInTheDocument()
  })

  it('lists one line per species with counts and links', () => {
    worldRef.current.creatures = [
      createMockCreature({ diet: 'HERBIVORE', movement: 'CRAWLER', size: 'MEDIUM' }),
      createMockCreature({ diet: 'HERBIVORE', movement: 'CRAWLER', size: 'MEDIUM' }),
      createMockCreature({ diet: 'CARNIVORE', movement: 'HOPPER', size: 'LARGE' }),
    ]
    worldRef.current.plants = [createMockPlant(), createMockPlant(), createMockPlant({ type: 'MEAT' })]

    render(<FoodWebPanel />)

    expect(screen.getByText('Herbivore · Crawler · Medium')).toBeInTheDocument()
    expect(screen.getByText('Carnivore · Hopper · Large')).toBeInTheDocument()
    expect(screen.getByText('2 Plants')).toBeInTheDocument()
    expect(screen.getByText('1 Meat')).toBeInTheDocument()
    expect(screen.getByText(/Eats: Plants/)).toBeInTheDocument()
    expect(screen.getAllByText(/Eaten by: Carnivores/)).toHaveLength(2)
  })

  it('refreshes once per second', () => {
    render(<FoodWebPanel />)
    expect(screen.getByText(/No creatures yet/)).toBeInTheDocument()

    act(() => {
      worldRef.current.creatures.push(createMockCreature({ diet: 'HERBIVORE' }))
      vi.advanceTimersByTime(1000)
    })

    expect(screen.queryByText(/No creatures yet/)).not.toBeInTheDocument()
    expect(screen.getByText('Herbivore · Crawler · Medium')).toBeInTheDocument()
  })
})
