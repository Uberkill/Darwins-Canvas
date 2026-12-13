import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { JournalPanel } from './JournalPanel'
import { worldRef } from '../../engine/worldRef'
import { useUIStore } from '../../store/useUIStore'
import { audio } from '../../engine/audioEngine'
import { createMockCreature } from '../../test/factories'

vi.mock('../../engine/audioEngine', () => ({ audio: { playUIClick: vi.fn() } }))

describe('JournalPanel', () => {
  beforeEach(() => {
    worldRef.current.journal = []
    worldRef.current.creatures = []
    useUIStore.setState({ selectedCreatureId: null, cameraMode: 'FREE', isPauseMenuOpen: true })
    vi.mocked(audio.playUIClick).mockReset()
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

  it('focuses a living creature from its entry and closes the pause menu', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'alive-id' })]
    worldRef.current.journal = [
      { t: 5, type: 'KILL', textKey: 'kill', creatureIds: ['alive-id'], data: { predator: 'Fang', prey: 'Hop' } },
    ]
    render(<JournalPanel />)

    fireEvent.click(screen.getByRole('button', { name: /Fang hunted Hop/ }))

    expect(audio.playUIClick).toHaveBeenCalled()
    expect(useUIStore.getState().selectedCreatureId).toBe('alive-id')
    expect(useUIStore.getState().cameraMode).toBe('TRACKING')
    expect(useUIStore.getState().isPauseMenuOpen).toBe(false)
  })

  it('searches entries by their visible text, including creature names', () => {
    worldRef.current.journal = [
      { t: 5, type: 'KILL', textKey: 'kill', data: { predator: 'Fang', prey: 'Hop' } },
      { t: 70, type: 'WEATHER', textKey: 'weather', data: { weather: 'rain' } },
      { t: 80, type: 'EVENT', textKey: 'clanDiscovery', data: { clan: 'Ember', knowledge: 'Fire' } },
    ]
    render(<JournalPanel />)

    fireEvent.change(screen.getByLabelText('Search journal entries'), { target: { value: 'fang' } })
    expect(screen.getByText('Fang hunted Hop')).toBeDefined()
    expect(screen.queryByText('Weather turned to rain')).toBeNull()

    fireEvent.change(screen.getByLabelText('Search journal entries'), { target: { value: 'ember' } })
    expect(screen.getByText('The Ember clan discovered Fire')).toBeDefined()
    expect(screen.queryByText('Fang hunted Hop')).toBeNull()
  })

  it('combines the search with the category filter', () => {
    worldRef.current.journal = [
      { t: 5, type: 'KILL', textKey: 'kill', data: { predator: 'Fang', prey: 'Hop' } },
      { t: 70, type: 'WEATHER', textKey: 'weather', data: { weather: 'rain' } },
    ]
    render(<JournalPanel />)

    fireEvent.change(screen.getByLabelText('Search journal entries'), { target: { value: 'a' } })
    fireEvent.click(screen.getByRole('tab', { name: 'Ecology' }))
    expect(screen.getByText('Weather turned to rain')).toBeDefined()
    expect(screen.queryByText('Fang hunted Hop')).toBeNull()
  })

  it('explains when the search has no matches and recovers when cleared', () => {
    worldRef.current.journal = [
      { t: 5, type: 'KILL', textKey: 'kill', data: { predator: 'Fang', prey: 'Hop' } },
    ]
    render(<JournalPanel />)

    const search = screen.getByLabelText('Search journal entries')
    fireEvent.change(search, { target: { value: 'dragon' } })
    expect(screen.getByText('No events match "dragon".')).toBeDefined()

    fireEvent.change(search, { target: { value: '' } })
    expect(screen.getByText('Fang hunted Hop')).toBeDefined()
  })

  it('shows an empty message for a filter with no matches', () => {
    worldRef.current.journal = [
      { t: 5, type: 'KILL', textKey: 'kill', data: { predator: 'Fang', prey: 'Hop' } },
    ]
    render(<JournalPanel />)

    fireEvent.click(screen.getByRole('tab', { name: 'Ecology' }))

    expect(screen.getByText('No ecology events yet.')).toBeDefined()
  })

  it('renders an icon for every entry type and formats the time', () => {
    const types = ['KILL', 'STARVED', 'PERISHED', 'OLD_AGE', 'BORN', 'LEVEL_UP', 'EXTINCTION', 'IMMIGRATION', 'WEATHER', 'EVENT', 'MILESTONE', 'PLAYER_TOOL'] as const
    worldRef.current.journal = types.map((type, i) => ({ t: 70 + i, type, textKey: 'x', data: {} }))
    const { container } = render(<JournalPanel />)

    expect(container.querySelectorAll('.journal-icon').length).toBe(types.length)
    expect(screen.getAllByText('1:10').length).toBeGreaterThan(0)
  })
})
