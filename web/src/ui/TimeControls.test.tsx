import { render, screen, act, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../engine/audioEngine', () => ({ audio: { playUIClick: vi.fn() } }))

import { TimeControls } from './TimeControls'
import { worldRef } from '../engine/worldRef'
import { createMockWorld } from '../test/factories'
import { useEngineStore } from '../store/useEngineStore'
import { useUIStore } from '../store/useUIStore'
import { stubRaf } from '../test/raf'
import { DAY_NIGHT_CYCLE_DURATION } from '../constants'
import { audio } from '../engine/audioEngine'

describe('TimeControls', () => {
  let raf: ReturnType<typeof stubRaf>

  beforeEach(() => {
    raf = stubRaf()
    worldRef.current = createMockWorld({ totalTime: 0, timeOfDay: 0.1 })
    useEngineStore.setState({ timeScale: 1, previousTimeScale: 2 })
    vi.mocked(audio.playUIClick).mockReset()
  })

  const frame = () => act(() => { raf.next()?.(0) })

  it('shows the day counter and sun during the day', () => {
    render(<TimeControls />)

    expect(screen.getByText('Day 1')).toBeInTheDocument()
    expect(document.querySelector('.time-icon-media.day')).not.toBeNull()
  })

  it('follows the world clock each frame', () => {
    render(<TimeControls />)
    act(() => {
      worldRef.current.totalTime = DAY_NIGHT_CYCLE_DURATION * 2
      worldRef.current.timeOfDay = 0.8
    })

    frame()

    expect(screen.getByText('Day 3')).toBeInTheDocument()
    expect(document.querySelector('.time-icon-media.night')).not.toBeNull()
  })

  it('toggles pause and resume', () => {
    render(<TimeControls />)

    fireEvent.click(screen.getByRole('button', { name: /Pause simulation/ }))
    expect(useEngineStore.getState().timeScale).toBe(0)
    expect(audio.playUIClick).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /Resume simulation/ }))
    expect(useEngineStore.getState().timeScale).toBe(2) // the previous speed
  })

  it('sets each speed', () => {
    render(<TimeControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Speed 0.25x' }))
    expect(useEngineStore.getState().timeScale).toBe(0.25)
    fireEvent.click(screen.getByRole('button', { name: 'Speed 1x' }))
    expect(useEngineStore.getState().timeScale).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Speed 2x' }))
    expect(useEngineStore.getState().timeScale).toBe(2)
    fireEvent.click(screen.getByRole('button', { name: 'Speed 10x' }))
    expect(useEngineStore.getState().timeScale).toBe(10)
    expect(audio.playUIClick).toHaveBeenCalledTimes(4)
  })

  it('resumes at the slow speed after a pause', () => {
    render(<TimeControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Speed 0.25x' }))
    fireEvent.click(screen.getByRole('button', { name: /Pause simulation/ }))
    expect(useEngineStore.getState().timeScale).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: /Resume simulation/ }))
    expect(useEngineStore.getState().timeScale).toBe(0.25)
  })

  it('opens the rewind timeline', () => {
    useUIStore.setState({ isTimelineOpen: false })
    render(<TimeControls />)

    fireEvent.click(screen.getByRole('button', { name: 'Rewind timeline' }))

    expect(useUIStore.getState().isTimelineOpen).toBe(true)
    useUIStore.setState({ isTimelineOpen: false })
  })
})
