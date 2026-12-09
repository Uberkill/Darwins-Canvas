import { useSyncExternalStore } from 'react'
import { worldRef } from '../../engine/worldRef'
import { useScenarioStore } from './useScenarioStore'
import './ScenarioHUD.css'

function subscribe(onChange: () => void): () => void {
  const interval = setInterval(onChange, 500)
  return () => clearInterval(interval)
}

function getElapsed(): number {
  return Math.floor(worldRef.current.totalTime)
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function ScenarioHUD() {
  const scenario = useScenarioStore((s) => s.activeScenario)
  const status = useScenarioStore((s) => s.status)
  const elapsed = useSyncExternalStore(subscribe, getElapsed)

  if (!scenario || status !== 'running') return null

  return (
    <div className="scenario-hud">
      <div className="scenario-hud-header">
        <span className="scenario-hud-name">{scenario.name}</span>
        {/* The timer is not a live region: announcing every second is noise. */}
        <span className="scenario-hud-timer">{formatElapsed(elapsed)}</span>
      </div>
      <div className="scenario-hud-objective" role="status">{scenario.rules.objective}</div>
    </div>
  )
}
