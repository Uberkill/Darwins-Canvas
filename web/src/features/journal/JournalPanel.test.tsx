import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { JournalPanel } from './JournalPanel'
import { worldRef } from '../../engine/worldRef'

describe('JournalPanel', () => {
  beforeEach(() => {
    worldRef.current.journal = []
    worldRef.current.creatures = []
  })

  it('shows the empty state', () => {
    render(<JournalPanel />)
    expect(screen.getByText(/Nothing has happened yet/i)).toBeDefined()
  })

  it('groups entries by minute and filters by category', () => {
    worldRef.current.journal = [
      { t: 5, type: 'KILL', textKey: 'kill', data: { predator: 'Fang', prey: 'Hop' } },
      { t: 70, type: 'WEATHER', textKey: 'weather', data: { weather: 'rain' } },
    ]
    render(<JournalPanel />)

    expect(screen.getByText('Fang hunted Hop')).toBeDefined()
    expect(screen.getByText('Minute 1')).toBeDefined()

    fireEvent.click(screen.getByRole('tab', { name: 'Ecology' }))
    expect(screen.queryByText('Fang hunted Hop')).toBeNull()
    expect(screen.getByText('Weather turned to rain')).toBeDefined()

    fireEvent.click(screen.getByRole('tab', { name: 'Life' }))
    expect(screen.getByText('Fang hunted Hop')).toBeDefined()
    expect(screen.queryByText('Weather turned to rain')).toBeNull()
  })

  it('disables entries whose creature is no longer alive', () => {
    worldRef.current.journal = [
      { t: 5, type: 'STARVED', textKey: 'starved', creatureIds: ['dead-id'], data: { name: 'Hop' } },
    ]
    render(<JournalPanel />)
    const entry = screen.getByRole('button', { name: /Hop starved/ }) as HTMLButtonElement
    expect(entry.disabled).toBe(true)
  })
})
