import { Trophy, Skull } from 'lucide-react'
import { useScenarioStore } from './useScenarioStore'
import { audio } from '../../engine/audioEngine'
import './ScenarioResultModal.css'

export function ScenarioResultModal() {
  const scenario = useScenarioStore((s) => s.activeScenario)
  const status = useScenarioStore((s) => s.status)
  const resultScore = useScenarioStore((s) => s.resultScore)
  const best = useScenarioStore((s) => s.best)
  const stop = useScenarioStore((s) => s.stop)

  if (!scenario || (status !== 'won' && status !== 'lost')) return null

  const won = status === 'won'
  const bestScore = best[scenario.scoreKey]

  return (
    <div className="scenario-result-backdrop">
      <div
        className="scenario-result-modal"
        role="dialog"
        aria-modal="true"
        aria-label={won ? 'Expedition complete' : 'Expedition failed'}
      >
        <div className={`scenario-result-icon ${won ? 'won' : 'lost'}`}>
          {won ? <Trophy size={48} /> : <Skull size={48} />}
        </div>
        <h2 className="scenario-result-title">
          {won ? 'Expedition Complete!' : 'Expedition Failed'}
        </h2>
        <p className="scenario-result-name">{scenario.name}</p>
        {won && resultScore !== null ? (
          <p className="scenario-result-score">
            Score {resultScore}
            {bestScore === resultScore ? ' - New Best!' : bestScore ? ` - Best ${bestScore}` : ''}
          </p>
        ) : (
          <p className="scenario-result-score">The ecosystem could not hold.</p>
        )}

        <div className="scenario-result-actions">
          <button className="pause-btn" onClick={() => { audio.playUIClick(); stop() }}>
            Keep Watching
          </button>
          <button
            className="pause-btn primary"
            onClick={() => {
              audio.playUIClick()
              window.dispatchEvent(new CustomEvent('QUIT_TO_TITLE'))
            }}
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  )
}
