import { useEffect } from 'react'
import { worldRef } from '../../engine/worldRef'
import { digestWorld } from '../../utils/worldDigest'
import { evaluateScenario } from './scenarioSystem'
import { useScenarioStore } from './useScenarioStore'
import type { ScenarioContext } from './scenarioTypes'

/**
 * Evaluates the active expedition at 1 Hz while a world runs.
 *
 * Like milestones this is presentation work on a UI interval: the simulation
 * never depends on scenario state.
 */
export function useScenarioRunner(isPlaying: boolean): void {
  useEffect(() => {
    if (!isPlaying) return

    useScenarioStore.getState().loadBest()

    const interval = setInterval(() => {
      const { activeScenario, status } = useScenarioStore.getState()
      if (!activeScenario || status !== 'running') return

      const world = worldRef.current
      const context: ScenarioContext = {
        world,
        digest: digestWorld(world.creatures),
        journal: world.journal ?? [],
        elapsed: world.totalTime,
      }

      const outcome = evaluateScenario(activeScenario, context)
      if (outcome !== 'running') {
        const score = outcome === 'won' ? activeScenario.rules.score(context) : null
        useScenarioStore.getState().finish(outcome, score)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [isPlaying])
}
