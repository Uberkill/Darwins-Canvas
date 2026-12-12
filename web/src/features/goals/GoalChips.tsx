import { useEffect, useRef, useState } from 'react'
import { Check, Flag, X } from 'lucide-react'
import { useGoalsStore } from './useGoalsStore'
import { readGoalSnapshot } from './goalSnapshot'
import { GOALS, goalById } from './goalsConfig'
import type { GoalBaseline } from './goalsEngine'
import './GoalChips.css'

/**
 * GoalChips - the rotating objective card.
 *
 * Three goals are visible at once, detected from the live world every half
 * second. A finished goal is replaced by the next one, and the first-session
 * set pays the original First Steps reward.
 */
export function GoalChips() {
  const activeIds = useGoalsStore((state) => state.activeIds)
  const progress = useGoalsStore((state) => state.progress)
  const completedIds = useGoalsStore((state) => state.completedIds)
  const lastCompleted = useGoalsStore((state) => state.lastCompleted)
  const update = useGoalsStore((state) => state.update)
  // Dismissal is view state: a new world starts with the card again.
  const [dismissed, setDismissed] = useState(false)
  // Deltas are measured from the moment this card mounts (one world session).
  const baseline = useRef<GoalBaseline | null>(null)

  useEffect(() => {
    baseline.current ??= readGoalSnapshot()
    const tick = () => update(readGoalSnapshot(), baseline.current!)
    tick()
    const interval = setInterval(tick, 500)
    return () => clearInterval(interval)
  }, [update])

  if (dismissed) return null

  const goals = activeIds.map(goalById).filter((goal) => goal !== undefined)
  if (goals.length === 0) return null

  return (
    <div className="goal-chips" role="group" aria-label="Goals">
      {/* Only completions are announced, not every progress tick. */}
      <span className="sr-only" role="status">
        {lastCompleted ? `Goal complete: ${lastCompleted}` : ''}
      </span>
      <div className="goal-chips-header">
        <Flag size={18} />
        <span>Goals</span>
        <span className="goal-chips-count">{completedIds.length}/{GOALS.length}</span>
        <button className="goal-chips-dismiss" onClick={() => setDismissed(true)} aria-label="Dismiss goals">
          <X size={14} />
        </button>
      </div>
      <ul>
        {goals.map((goal) => {
          const value = Math.min(progress[goal.id] ?? 0, goal.target)
          const done = value >= goal.target
          return (
            <li key={goal.id} className={done ? 'done' : ''}>
              <span className="goal-check">{done && <Check size={12} strokeWidth={4} />}</span>
              <div className="goal-body">
                <div className="goal-line">
                  <span className="goal-label">{goal.label}</span>
                  <span className="goal-progress">{value}/{goal.target}</span>
                </div>
                <span className="goal-bar" aria-hidden="true">
                  <span style={{ width: `${(value / goal.target) * 100}%` }} />
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
