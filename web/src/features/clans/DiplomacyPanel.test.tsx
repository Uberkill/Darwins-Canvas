import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DiplomacyPanel } from './DiplomacyPanel'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'
import { adjustRelation, getRelation } from '../../engine/relations'
import { useSettingsStore } from '../../store/useSettingsStore'

vi.mock('../../engine/audioEngine', () => ({ audio: { playUIPop: vi.fn() } }))

describe('DiplomacyPanel', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = createMockWorld()
    worldRef.current.clans = [
      { id: 'a', name: 'Ember', color: '#FF6B9E', foundedAt: 0 },
      { id: 'b', name: 'Moss', color: '#00D8A1', foundedAt: 0 },
    ]
    worldRef.current.devotion = { faith: 100, fear: 100 }
    useSettingsStore.setState({ simpleWords: false })
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('renders nothing with fewer than two living clans', () => {
    worldRef.current.clans = [worldRef.current.clans![0]]
    const { container } = render(<DiplomacyPanel />)
    expect(container.firstChild).toBeNull()
  })

  it('shows the pair, its stance and the devotion pools', () => {
    render(<DiplomacyPanel />)
    expect(screen.getByText('Ember')).toBeInTheDocument()
    expect(screen.getByText('Moss')).toBeInTheDocument()
    expect(screen.getByText('Neutral 0')).toBeInTheDocument()
    expect(screen.getByLabelText('Faith 100, Fear 100')).toBeInTheDocument()
  })

  it('gifts to warm the pair and re-reads the world', () => {
    render(<DiplomacyPanel />)

    fireEvent.click(screen.getByRole('button', { name: /Gift/ }))

    expect(getRelation(worldRef.current, 'a', 'b')).toBe(15)
    expect(screen.getByText('Faith 90')).toBeInTheDocument()
    expect(screen.getByText('Friendly +15')).toBeInTheDocument()
  })

  it('incites toward war, then brokers peace', () => {
    render(<DiplomacyPanel />)

    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: /Incite/ }))
    expect(getRelation(worldRef.current, 'a', 'b')).toBe(-60)
    expect(screen.getByText('War -60')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Peace/ }))
    expect(getRelation(worldRef.current, 'a', 'b')).toBe(-20)
    expect(screen.queryByRole('button', { name: /Peace/ })).not.toBeInTheDocument()
  })

  it('disables actions the pools cannot pay for', () => {
    worldRef.current.devotion = { faith: 0, fear: 0 }
    render(<DiplomacyPanel />)

    expect(screen.getByRole('button', { name: /Gift/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Incite/ })).toBeDisabled()
  })

  it('hides peace outside a war', () => {
    adjustRelation(worldRef.current, 'a', 'b', -10)
    render(<DiplomacyPanel />)
    expect(screen.queryByRole('button', { name: /Peace/ })).not.toBeInTheDocument()
  })

  it('speaks plainly when Simple Words is on', () => {
    useSettingsStore.setState({ simpleWords: true })
    render(<DiplomacyPanel />)

    expect(screen.getByText('Clan friendships')).toBeInTheDocument()
    expect(screen.getByText('Just met 0')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Give a gift/ })).toBeInTheDocument()
  })
})
