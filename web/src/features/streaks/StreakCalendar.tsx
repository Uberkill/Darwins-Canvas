import { getDateKey } from '../scenarios/scenarioDefinitions'
import { useStreakStore } from './useStreakStore'
import './StreakCalendar.css'

const DAYS = 28

/**
 * StreakCalendar - the last four weeks of play, with the current streak.
 *
 * Reads the persisted streak store; played days are filled, today is ringed.
 */
export function StreakCalendar() {
  const playedDates = useStreakStore((s) => s.playedDates)
  const streak = useStreakStore((s) => s.streak)
  const best = useStreakStore((s) => s.best)

  const played = new Set(playedDates)
  const today = getDateKey()
  const days: string[] = []
  const cursor = new Date()
  cursor.setDate(cursor.getDate() - (DAYS - 1))
  for (let i = 0; i < DAYS; i++) {
    days.push(getDateKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }

  return (
    <div className="streak-calendar" aria-label="Daily calendar">
      <div className="streak-header">
        <span className="streak-flame">{streak} day streak</span>
        <span className="streak-best">Best {best}</span>
      </div>
      <div className="streak-grid" role="list">
        {days.map((key) => {
          const isPlayed = played.has(key)
          return (
            <span
              key={key}
              role="listitem"
              className={`streak-day ${isPlayed ? 'played' : ''} ${key === today ? 'today' : ''}`}
              title={key}
              aria-label={`${key}${isPlayed ? ' played' : ''}`}
            />
          )
        })}
      </div>
    </div>
  )
}
