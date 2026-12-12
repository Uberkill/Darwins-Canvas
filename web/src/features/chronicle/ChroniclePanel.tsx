import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { formatJournalEntry } from '../../engine/journal'
import { buildChronicle, formatChronicleTime } from './chronicle'
import './ChroniclePanel.css'

/**
 * ChroniclePanel - the pause-menu history of the current world.
 *
 * Reads worldRef at 1 Hz like the other HUD panels; chapters are derived from
 * the journal on every read, so there is nothing to keep in sync.
 */
export function ChroniclePanel() {
  const [chapters, setChapters] = useState(() => buildChronicle(worldRef.current.journal))

  useEffect(() => {
    const interval = setInterval(() => setChapters(buildChronicle(worldRef.current.journal)), 1000)
    return () => clearInterval(interval)
  }, [])

  if (chapters.length === 0) {
    return <p className="chronicle-empty">No history yet - the journal writes the first chapter.</p>
  }

  return (
    <div className="chronicle-panel">
      <div className="chronicle-summary" role="status">
        {chapters.length} chapter{chapters.length === 1 ? '' : 's'} in this world
      </div>
      <ol className="chronicle-list">
        {[...chapters].reverse().map((chapter) => (
          <li key={chapter.id} className="chronicle-chapter">
            <h3 className="chronicle-title">{chapter.title}</h3>
            <span className="chronicle-range">
              {formatChronicleTime(chapter.from)} - {formatChronicleTime(chapter.to)}
              {' '}- {chapter.entries.length} event{chapter.entries.length === 1 ? '' : 's'}
            </span>
            <ul className="chronicle-entries">
              {chapter.entries.map((entry, index) => (
                <li key={`${entry.t}-${index}`} className="chronicle-entry">
                  <span className="chronicle-entry-time">{formatChronicleTime(entry.t)}</span>
                  {formatJournalEntry(entry)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  )
}
