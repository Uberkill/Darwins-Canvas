import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeathPostMortems } from './DeathPostMortems'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'
import type { JournalEntry } from '../../types'

function push(entry: Omit<JournalEntry, 't'>): void {
  worldRef.current.journal!.push({ t: 0, ...entry })
}

function tick(ms = 500): void {
  act(() => { vi.advanceTimersByTime(ms) })
}

describe('DeathPostMortems', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = { ...createMockWorld(), journal: [] }
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('explains a starvation', () => {
    render(<DeathPostMortems />)

    push({ type: 'STARVED', textKey: 'starved', data: { name: 'Munch' } })
    tick()

    expect(screen.getByText('Munch starved')).toBeInTheDocument()
    expect(screen.getByText(/No food left/)).toBeInTheDocument()
  })

  it('names the predator and prey for a hunt', () => {
    render(<DeathPostMortems />)

    push({ type: 'KILL', textKey: 'kill', data: { predator: 'Fang', prey: 'Pip' } })
    tick()

    expect(screen.getByText('Pip was hunted')).toBeInTheDocument()
    expect(screen.getByText('By Fang.')).toBeInTheDocument()
  })

  it('explains a drowning', () => {
    render(<DeathPostMortems />)

    push({ type: 'PERISHED', textKey: 'drowned', data: { name: 'Splash' } })
    tick()

    expect(screen.getByText('Splash drowned')).toBeInTheDocument()
    expect(screen.getByText(/Hoppers can/)).toBeInTheDocument()
  })

  it('explains old age and a generic perishing', () => {
    render(<DeathPostMortems />)

    push({ type: 'OLD_AGE', textKey: 'oldAge', data: { name: 'Elder' } })
    tick()
    expect(screen.getByText('Elder died of old age')).toBeInTheDocument()

    // One toast at a time: let the first expire before the second shows.
    tick(4500)
    push({ type: 'PERISHED', textKey: 'perished', data: { name: 'Wisp' } })
    tick()
    expect(screen.getByText('Wisp perished')).toBeInTheDocument()
  })

  it('ignores deaths already in the journal at mount', () => {
    push({ type: 'STARVED', textKey: 'starved', data: { name: 'Old News' } })

    render(<DeathPostMortems />)
    tick()

    expect(screen.queryByText('Old News starved')).not.toBeInTheDocument()
  })

  it('ignores entries that are not deaths', () => {
    render(<DeathPostMortems />)

    push({ type: 'BORN', textKey: 'newGeneration', data: { name: 'Kid', generation: 2 } })
    tick()

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('queues notices and shows one at a time', () => {
    render(<DeathPostMortems />)

    push({ type: 'STARVED', textKey: 'starved', data: { name: 'One' } })
    push({ type: 'STARVED', textKey: 'starved', data: { name: 'Two' } })
    tick()

    expect(screen.getByText('One starved')).toBeInTheDocument()
    expect(screen.queryByText('Two starved')).not.toBeInTheDocument()
  })

  it('caps the queue, dropping the oldest deaths', () => {
    render(<DeathPostMortems />)

    for (let i = 0; i < 6; i++) {
      push({ type: 'STARVED', textKey: 'starved', data: { name: `C${i}` } })
    }
    tick()

    // Only the newest four are kept, and they show one at a time.
    expect(screen.getByText('C2 starved')).toBeInTheDocument()
    expect(screen.queryByText('C0 starved')).not.toBeInTheDocument()

    tick(4500)
    expect(screen.getByText('C3 starved')).toBeInTheDocument()
  })

  it('auto-dismisses after a few seconds', () => {
    render(<DeathPostMortems />)

    push({ type: 'STARVED', textKey: 'starved', data: { name: 'Brief' } })
    tick()
    expect(screen.getByText('Brief starved')).toBeInTheDocument()

    tick(4500)
    expect(screen.queryByText('Brief starved')).not.toBeInTheDocument()
  })

  it('dismisses on request', () => {
    render(<DeathPostMortems />)

    push({ type: 'STARVED', textKey: 'starved', data: { name: 'Gone' } })
    tick()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss post-mortem' }))

    expect(screen.queryByText('Gone starved')).not.toBeInTheDocument()
  })
})
