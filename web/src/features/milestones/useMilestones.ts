import { useEffect } from 'react'
import { worldRef } from '../../engine/worldRef'
import { MILESTONES } from './milestoneDefinitions'
import { buildMilestoneContext, evaluateMilestones } from './milestoneSystem'
import { useMilestoneStore } from './useMilestoneStore'

/**
 * Checks milestones once per second while a world is running.
 *
 * Runs on a UI interval instead of the fixed simulation step: achievements
 * are presentation, and the 1 Hz cadence keeps the O(n) digest cheap.
 */
export function useMilestones(isPlaying: boolean): void {
  useEffect(() => {
    if (!isPlaying) return

    useMilestoneStore.getState().load()

    const check = () => {
      const state = useMilestoneStore.getState()
      if (!state.loaded) return
      const context = buildMilestoneContext(worldRef.current)
      const found = evaluateMilestones(MILESTONES, context, state.unlocked)
      if (found.length > 0) state.unlock(found)
    }

    const interval = setInterval(check, 1000)
    return () => clearInterval(interval)
  }, [isPlaying])
}
