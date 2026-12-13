import { useEffect } from 'react'
import { SCENARIOS, getDailyScenario, getDateKey } from './scenarioDefinitions'
import { useScenarioStore } from './useScenarioStore'
import { ScenarioIcon } from './ScenarioIcon'
import { audio } from '../../engine/audioEngine'
import type { Scenario } from './scenarioTypes'
import { StreakCalendar } from '../streaks/StreakCalendar'
import './ScenarioPicker.css'

interface Props {
  onStart: (scenario: Scenario) => void
}

export function ScenarioPicker({ onStart }: Props) {
  const best = useScenarioStore((s) => s.best)
  const loadBest = useScenarioStore((s) => s.loadBest)

  useEffect(() => {
    loadBest()
  }, [loadBest])

  const daily: Scenario = { ...getDailyScenario(), icon: 'Calendar' }
  const cards: { scenario: Scenario; subtitle?: string }[] = [
    ...SCENARIOS.map((scenario) => ({ scenario })),
    { scenario: daily, subtitle: `Today - ${getDateKey()}` },
  ]

  return (
    <div className="scenario-picker">
      <h2 className="scenario-picker-title">Expeditions</h2>
      <p className="scenario-picker-sub">
        Self-contained challenges in the same terrarium. Your save slots are untouched.
      </p>

      <StreakCalendar />

      <div className="scenario-list">
        {cards.map(({ scenario, subtitle }) => {
          const record = best[scenario.scoreKey]
          return (
            <button
              key={scenario.scoreKey}
              className={`scenario-card ${scenario.isDaily ? 'daily' : ''}`}
              onClick={() => {
                audio.playUIClick()
                onStart(scenario)
              }}
            >
              <span className="scenario-card-icon">
                <ScenarioIcon name={scenario.icon} />
              </span>
              <span className="scenario-card-body">
                <span className="scenario-card-title">
                  {scenario.name}
                  {subtitle && <span className="scenario-card-sub">{subtitle}</span>}
                </span>
                <span className="scenario-card-tagline">{scenario.tagline}</span>
                <span className="scenario-card-objective">{scenario.rules.objective}</span>
              </span>
              <span className="scenario-card-best">{record ? `Best ${record}` : 'No record'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
