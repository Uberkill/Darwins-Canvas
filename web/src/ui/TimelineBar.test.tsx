import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TimelineBar } from './TimelineBar'
import { useUIStore } from '../store/useUIStore'
import { useEngineStore } from '../store/useEngineStore'
import { worldRef } from '../engine/worldRef'
import { createMockCreature, createMockWorld } from '../test/factories'
import { recordTimeline, resetTimeline } from '../engine/timeline'

vi.mock('../engine/audioEngine', () => ({ audio: { playUIClick: vi.fn() } }))

describe('TimelineBar', () => {
  const original = worldRef.current

  beforeEach(() => {
    worldRef.current = createMockWorld()
    resetTimeline()
    useUIStore.setState({ isTimelineOpen: true, selectedCreatureId: null })
    useEngineStore.setState({ timeScale: 2, previousTimeScale: 2 })
  })

  afterEach(() => {
    worldRef.current = original
    resetTimeline()
  })

  it('pauses the world when it opens', () => {
    render(<TimelineBar />)
    expect(useEngineStore.getState().timeScale).toBe(0)
  })

  it('explains an empty buffer', () => {
    render(<TimelineBar />)
    expect(screen.getByText(/Nothing to rewind yet/)).toBeInTheDocument()
  })

  it('scrubs back, restores the world and resumes from there', () => {
    worldRef.current.creatures = [createMockCreature({ id: 'one' })]
    worldRef.current.totalTime = 0
    recordTimeline(worldRef.current)
    worldRef.current.totalTime = 5
    recordTimeline(worldRef.current)
    worldRef.current.creatures = []
    worldRef.current.totalTime = 10
    recordTimeline(worldRef.current)

    render(<TimelineBar />)

    const slider = screen.getByLabelText('Rewind position') as HTMLInputElement
    expect(slider.max).toBe('2')
    expect(slider.value).toBe('2')
    expect(screen.getByRole('status')).toHaveTextContent('0:10 - now')
    expect(screen.getByText('0:10 now')).toBeInTheDocument()
    expect(screen.queryByText(/drops the future/)).not.toBeInTheDocument()

    fireEvent.change(slider, { target: { value: '0' } })

    expect(worldRef.current.totalTime).toBe(0)
    expect(worldRef.current.creatures.map((creature) => creature.id)).toEqual(['one'])
    expect(screen.getByRole('status')).toHaveTextContent('0:00 - 10s ago')
    expect(screen.getByText(/drops the future/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Resume from here' }))

    expect(useUIStore.getState().isTimelineOpen).toBe(false)
    expect(useEngineStore.getState().timeScale).toBe(2)
  })

  it('stays paused when the world was paused before opening', () => {
    useEngineStore.setState({ timeScale: 0, previousTimeScale: 2 })
    render(<TimelineBar />)

    fireEvent.click(screen.getByRole('button', { name: 'Resume from here' }))

    expect(useEngineStore.getState().timeScale).toBe(0)
  })

  it('closes on Escape and stays paused', () => {
    render(<TimelineBar />)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(useUIStore.getState().isTimelineOpen).toBe(false)
    expect(useEngineStore.getState().timeScale).toBe(0)
  })
})
