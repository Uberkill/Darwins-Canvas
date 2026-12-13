import { useEffect } from 'react'
import { SCENARIOS, getDailyScenario, getDateKey } from './scenarioDefinitions'
import { useScenarioStore } from './useScenarioStore'
import { ScenarioIcon } from './ScenarioIcon'
import { audio } from '../../engine/audioEngine'
import type { Scenario } from './scenarioTypes'
import { StreakCalendar } from '../streaks/StreakCalendar'
import { CAMPAIGNS } from '../campaigns/campaignDefinitions'
import { useCampaignStore } from '../campaigns/useCampaignStore'
import './ScenarioPicker.css'

interface Props {
  onStart: (scenario: Scenario) => void
}

export function ScenarioPicker({ onStart }: Props) {
  const best = useScenarioStore((s) => s.best)
  const loadBest = useScenarioStore((s) => s.loadBest)
  const completed = useCampaignStore((s) => s.completed)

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

      {CAMPAIGNS.map((campaign) => (
        <div key={campaign.id} className="campaign-strip">
          <h3 className="campaign-title">{campaign.title}</h3>
          <p className="campaign-tagline">{campaign.tagline}</p>
          <div className="campaign-chapters">
            {campaign.chapters.map((chapter, index) => {
              const done = completed.includes(chapter.id)
              const unlocked = index === 0 || completed.includes(campaign.chapters[index - 1].id)
              return (
                <button
                  key={chapter.id}
                  className={`campaign-chapter ${done ? 'done' : ''}`}
                  disabled={!unlocked || done}
                  onClick={() => {
                    audio.playUIClick()
                    onStart(chapter.scenario)
                  }}
                >
                  <span className="campaign-chapter-title">{chapter.title}</span>
                  <span className="campaign-chapter-state">
                    {done ? chapter.outro : unlocked ? chapter.intro : 'Locked - finish the chapter before it.'}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}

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
