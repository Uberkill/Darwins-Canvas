import { render, screen, act, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const rewards = vi.hoisted(() => ({ awardOnce: vi.fn() }))
vi.mock('../features/rewards/useRewardsStore', () => ({
  useRewardsStore: { getState: () => rewards },
}))

import { BossHUD } from './BossHUD'
import { worldRef } from '../engine/worldRef'
import { createMockWorld, createMockCreature } from '../test/factories'
import { useUIStore } from '../store/useUIStore'
import { BOSS_DEFEAT_REWARD } from '../features/rewards/rewardsConfig'

describe('BossHUD', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    rewards.awardOnce.mockReset().mockResolvedValue(undefined)
    worldRef.current = createMockWorld({
      creatures: [createMockCreature({ id: 'boss', name: 'Big One', level: 6, health: 50, maxHealth: 100 })],
    })
    useUIStore.setState({ selectedCreatureId: null, cameraMode: 'FREE', targetZoom: 1 })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const tick = (ms = 1000) => act(() => { vi.advanceTimersByTime(ms) })

  it('shows the strongest boss with its health', () => {
    render(<BossHUD />)

    expect(screen.getByRole('status')).toHaveTextContent('Big One')
    expect(screen.getByText('Lv 6')).toBeInTheDocument()
    expect(document.querySelector('.boss-hud-fill')).toHaveStyle({ width: '50%' })
  })

  it('hides without a boss', () => {
    worldRef.current.creatures = []
    const { container } = render(<BossHUD />)

    tick()

    expect(container).toBeEmptyDOMElement()
  })

  it('follows the boss with the camera', () => {
    render(<BossHUD />)

    fireEvent.click(screen.getByRole('button', { name: 'Watch' }))

    expect(useUIStore.getState().selectedCreatureId).toBe('boss')
    expect(useUIStore.getState().cameraMode).toBe('TRACKING')
    expect(useUIStore.getState().targetZoom).toBe(3)
  })

  it('stays dismissed for the same boss but returns for a new one', () => {
    render(<BossHUD />)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss boss alert' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    tick()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => {
      worldRef.current.creatures = [createMockCreature({ id: 'new-boss', name: 'Bigger', level: 7 })]
    })
    tick()

    expect(screen.getByRole('status')).toHaveTextContent('Bigger')
  })

  it('records and rewards a boss that falls', () => {
    render(<BossHUD />)
    act(() => { worldRef.current.creatures = [] })

    tick()

    expect(worldRef.current.journal?.some((e) => e.textKey === 'bossFell')).toBe(true)
    expect(rewards.awardOnce).toHaveBeenCalledWith('boss:boss', BOSS_DEFEAT_REWARD)
  })
})
