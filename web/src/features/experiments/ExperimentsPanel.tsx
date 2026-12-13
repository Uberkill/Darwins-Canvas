import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { EXPERIMENTS, EXPERIMENT_WINDOW, experimentById, startExperiment } from '../../engine/experiments'
import './ExperimentsPanel.css'

/**
 * ExperimentsPanel - predict, observe, compare.
 *
 * Each experiment applies one treatment and measures a number over a fixed
 * window of world time. Reads worldRef at 1 Hz like the other panels.
 */
export function ExperimentsPanel() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  const world = worldRef.current
  const running = world.scratchpad.experiment
  const last = world.scratchpad.lastExperiment
  const remaining = running
    ? Math.max(0, EXPERIMENT_WINDOW - Math.floor(world.totalTime - running.startedAt))
    : 0

  return (
    <div className="experiments-panel">
      {running && (
        <div className="experiment-live" role="status">
          Running: {experimentById(running.id)?.title} - {remaining}s left
        </div>
      )}

      {last && (
        <div className={`experiment-result ${last.correct ? 'correct' : 'wrong'}`} role="status">
          <span className="experiment-verdict">
            {last.correct ? 'Prediction confirmed' : 'Prediction wrong'}
          </span>
          <span className="experiment-numbers">
            {last.title}: {last.baseline} to {last.result} - you predicted a {last.predicted === 'UP' ? 'rise' : 'fall'}
          </span>
        </div>
      )}

      <ul className="experiment-list">
        {EXPERIMENTS.map((experiment) => (
          <li key={experiment.id} className="experiment-card">
            <span className="experiment-title">{experiment.title}</span>
            <span className="experiment-hypothesis">{experiment.hypothesis}</span>
            <span className="experiment-treatment">{experiment.treatment}</span>
            <button
              className="experiment-start"
              disabled={!!running}
              onClick={() => {
                startExperiment(world, experiment.id)
                setTick((tick) => tick + 1)
              }}
            >
              {running?.id === experiment.id ? 'Running' : 'Run experiment'}
            </button>
          </li>
        ))}
      </ul>

      <p className="experiment-hint">
        One change at a time, judged after a minute of world time. A wrong prediction teaches more than a lucky one.
      </p>
    </div>
  )
}
