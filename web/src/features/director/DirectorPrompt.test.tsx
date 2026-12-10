import { render, screen, act, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const director = vi.hoisted(() => ({ pickDirectorPrompt: vi.fn() }))

vi.mock('../../utils/director', () => ({ pickDirectorPrompt: director.pickDirectorPrompt }))

import { DirectorPrompt } from './DirectorPrompt'
import { worldRef } from '../../engine/worldRef'
import { createMockWorld, createMockCreature } from '../../test/factories'
import { useUIStore } from '../../store/useUIStore'

const tip = (over: Record<string, unknown> = {}) => ({
  id: 'tip',
  text: 'Try dropping food near the pond',
  cooldownSeconds: 60,
  ...over,
})

describe('DirectorPrompt', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    director.pickDirectorPrompt.mockReset().mockReturnValue(null)
    worldRef.current = createMockWorld({
      creatures: [createMockCreature({ id: 'c1' })],
      totalTime: 100,
      weather: 'CLEAR',
    })
    useUIStore.setState({ selectedCreatureId: null, cameraMode: 'FREE', isPauseMenuOpen: false })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const tick = () => act(() => { vi.advanceTimersByTime(1000) })

  it('shows nothing while the game is not playing', () => {
    director.pickDirectorPrompt.mockReturnValue(tip())
    render(<DirectorPrompt isPlaying={false} />)

    tick()

    expect(director.pickDirectorPrompt).not.toHaveBeenCalled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('surfaces a picked tip after one second', () => {
    director.pickDirectorPrompt.mockReturnValue(tip())
    render(<DirectorPrompt isPlaying />)

    tick()

    expect(screen.getByRole('status')).toHaveTextContent('Try dropping food near the pond')
    expect(director.pickDirectorPrompt).toHaveBeenCalledWith(expect.objectContaining({
      creatures: worldRef.current.creatures,
      weather: 'CLEAR',
      time: 100,
    }))
  })

  it('records a cooldown for the next pick', () => {
    director.pickDirectorPrompt.mockReturnValueOnce(tip()).mockReturnValue(null)
    render(<DirectorPrompt isPlaying />)

    tick()
    tick()

    expect(director.pickDirectorPrompt.mock.calls[1][0].cooldowns).toEqual({ tip: 160 })
  })

  it('dismisses the tip from its close button', () => {
    director.pickDirectorPrompt.mockReturnValue(tip())
    render(<DirectorPrompt isPlaying />)
    tick()

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('auto-dismisses after ten seconds', () => {
    director.pickDirectorPrompt.mockReturnValue(tip())
    render(<DirectorPrompt isPlaying />)
    tick()

    act(() => { vi.advanceTimersByTime(10000) })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('focuses the mentioned creature', () => {
    director.pickDirectorPrompt.mockReturnValue(tip({ creatureId: 'c1' }))
    render(<DirectorPrompt isPlaying />)
    tick()

    fireEvent.click(screen.getByRole('button', { name: 'Find this creature' }))

    expect(useUIStore.getState().selectedCreatureId).toBe('c1')
    expect(useUIStore.getState().cameraMode).toBe('TRACKING')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does not focus a creature that is no longer alive', () => {
    director.pickDirectorPrompt.mockReturnValue(tip({ creatureId: 'c1' }))
    render(<DirectorPrompt isPlaying />)
    tick()
    act(() => { worldRef.current.creatures = [] })

    fireEvent.click(screen.getByRole('button', { name: 'Find this creature' }))

    expect(useUIStore.getState().selectedCreatureId).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('hides the find action when the tip has no creature', () => {
    director.pickDirectorPrompt.mockReturnValue(tip())
    render(<DirectorPrompt isPlaying />)
    tick()

    expect(screen.queryByRole('button', { name: 'Find this creature' })).not.toBeInTheDocument()
  })

  it('clears the tip when the game stops', () => {
    director.pickDirectorPrompt.mockReturnValue(tip())
    const { rerender } = render(<DirectorPrompt isPlaying />)
    tick()
    expect(screen.getByRole('status')).toBeInTheDocument()

    rerender(<DirectorPrompt isPlaying={false} />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
