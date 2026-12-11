import type { InkAnalysis } from '../types'
import { inkModifiers, inkRadarPoints } from '../utils/inkStats'
import './InkRadar.css'

interface Props {
  analysis: InkAnalysis | null
}

const percent = (value: number) => `${Math.round((value - 1) * 100)}%`

/**
 * Live preview of how the current drawing shapes the creature: a three-axis
 * radar (health, speed, metabolism) fed by the ink analysis.
 */
export function InkRadar({ analysis }: Props) {
  const mods = analysis ? inkModifiers(analysis) : { health: 1, speed: 1, drain: 1 }

  return (
    <div className="ink-radar" aria-label="Drawing stat preview">
      <svg viewBox="0 0 120 120" className="ink-radar-svg" role="img" aria-label="Ink stat preview">
        <polygon points="60,14 96,77 24,77" className="ink-radar-grid" />
        <polygon points="60,35 78,66 42,66" className="ink-radar-grid" />
        <polygon points={inkRadarPoints(mods)} className="ink-radar-shape" />
        <text x="60" y="10" className="ink-radar-label">HP</text>
        <text x="104" y="86" className="ink-radar-label">SPD</text>
        <text x="8" y="86" className="ink-radar-label">MET</text>
      </svg>
      <div className="ink-radar-legend">
        <span>HP {percent(mods.health)}</span>
        <span>SPD {percent(mods.speed)}</span>
        <span>MET {percent(mods.drain)}</span>
      </div>
    </div>
  )
}
