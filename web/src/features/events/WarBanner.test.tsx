import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WarBanner } from './WarBanner'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld } from '../../test/factories'
import type { JournalEntry } from '../../types'

function push(entry: Omit<JournalEntry, 't'>): void {
  worldRef.current.journal!.push({ t: 0, ...entry })
}

function tick(ms = 500): void {
  act(() => { vi.advanceTimersByTime(ms) })
}

describe('WarBanner', () => {
  const original = worldRef.current

  beforeEach(() => {
    vi.useFakeTimers()
    worldRef.current = { ...createMockWorld(), journal: [] }
  })

  afterEach(() => {
    worldRef.current = original
    vi.useRealTimers()
  })

  it('announces a declared war', () => {
    render(<WarBanner />)

    push({ type: 'MILESTONE', textKey: 'warDeclared', data: { a: 'Ember Kin', b: 'Moss Folk' } })
    tick()

    expect(screen.getByText('War: Ember Kin against Moss Folk')).toBeInTheDocument()
  })

  it('announces a peace', () => {
    render(<WarBanner />)

    push({ type: 'MILESTONE', textKey: 'warEnded', data: { a: 'Ember Kin', b: 'Moss Folk' } })
    tick()

    expect(screen.getByText('Peace: Ember Kin and Moss Folk')).toBeInTheDocument()
  })

  it('announces a fallen stronghold', () => {
    render(<WarBanner />)

    push({ type: 'MILESTONE', textKey: 'structureSieged', data: { clan: 'Moss Folk', structure: 'Wall' } })
    tick()

    expect(screen.getByText('Moss Folk lost its Wall')).toBeInTheDocument()
  })

  it('ignores wars already in the journal at mount', () => {
    push({ type: 'MILESTONE', textKey: 'warDeclared', data: { a: 'Old', b: 'News' } })

    render(<WarBanner />)
    tick()

    expect(screen.queryByText(/Old/)).not.toBeInTheDocument()
  })

  it('ignores entries that are not war news', () => {
    render(<WarBanner />)

    push({ type: 'BORN', textKey: 'newGeneration', data: { name: 'Kid', generation: 2 } })
    tick()

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows one notice at a time and auto-dismisses', () => {
    render(<WarBanner />)

    push({ type: 'MILESTONE', textKey: 'warDeclared', data: { a: 'One', b: 'Two' } })
    push({ type: 'MILESTONE', textKey: 'warEnded', data: { a: 'One', b: 'Two' } })
    tick()

    expect(screen.getByText('War: One against Two')).toBeInTheDocument()
    expect(screen.queryByText('Peace: One and Two')).not.toBeInTheDocument()

    tick(5000)
    expect(screen.getByText('Peace: One and Two')).toBeInTheDocument()
  })

  it('dismisses on request', () => {
    render(<WarBanner />)

    push({ type: 'MILESTONE', textKey: 'warDeclared', data: { a: 'One', b: 'Two' } })
    tick()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss war notice' }))

    expect(screen.queryByText('War: One against Two')).not.toBeInTheDocument()
  })
})
