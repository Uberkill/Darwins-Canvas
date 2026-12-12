import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { formatJournalEntry } from '../../engine/journal'
import { buildChronicle, formatChronicleTime } from './chronicle'
import { buildClanPages } from './clanPage'
import './ChroniclePanel.css'

/**
 * ChroniclePanel - the pause-menu history of the current world.
 *
 * Two readings of the same world: chapters cut from the journal, and one
 * consolidated page per living clan. Reads worldRef at 1 Hz like the other
 * HUD panels; everything is derived, nothing is stored.
 */
export function ChroniclePanel() {
  const [view, setView] = useState<'chapters' | 'clans'>('chapters')
  const [chapters, setChapters] = useState(() => buildChronicle(worldRef.current.journal))

  useEffect(() => {
    const interval = setInterval(() => setChapters(buildChronicle(worldRef.current.journal)), 1000)
    return () => clearInterval(interval)
  }, [])

  const pages = view === 'clans' ? buildClanPages(worldRef.current) : []

  return (
    <div className="chronicle-panel">
      <div className="chronicle-view-toggle" role="tablist" aria-label="Chronicle view">
        <button role="tab" aria-selected={view === 'chapters'} onClick={() => setView('chapters')}>
          Chapters
        </button>
        <button role="tab" aria-selected={view === 'clans'} onClick={() => setView('clans')}>
          Clans
        </button>
      </div>

      {view === 'clans' ? (
        pages.length === 0 ? (
          <p className="chronicle-empty">No clans yet - creatures found them as they spawn.</p>
        ) : (
          <ul className="chronicle-clan-list">
            {pages.map((page) => (
              <li key={page.id} className="chronicle-clan">
                <div className="chronicle-clan-head">
                  <span className="chronicle-clan-dot" style={{ background: page.color }} aria-hidden="true" />
                  <span className="chronicle-clan-name">{page.name}</span>
                  <span className="chronicle-clan-stage">{page.stage.label}</span>
                </div>
                <span className="chronicle-clan-meta">
                  {page.members} member{page.members === 1 ? '' : 's'} - Devotion {page.devotion} - Culture {page.culture}
                </span>
                {page.structures.length > 0 && (
                  <span className="chronicle-clan-tags">
                    {page.structures.map((name) => <span key={name} className="chronicle-tag">{name}</span>)}
                  </span>
                )}
                {page.known.length > 0 && (
                  <span className="chronicle-clan-tags">
                    {page.known.map((id) => <span key={id} className="chronicle-tag meme">{id}</span>)}
                  </span>
                )}
                {(page.allies.length > 0 || page.rivals.length > 0) && (
                  <span className="chronicle-clan-ties">
                    {page.allies.map((tie) => (
                      <span key={`ally-${tie.name}`} className="chronicle-tie ally">Ally: {tie.name} +{tie.value}</span>
                    ))}
                    {page.rivals.map((tie) => (
                      <span key={`rival-${tie.name}`} className="chronicle-tie rival">Rival: {tie.name} {tie.value}</span>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )
      ) : chapters.length === 0 ? (
        <p className="chronicle-empty">No history yet - the journal writes the first chapter.</p>
      ) : (
        <>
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
        </>
      )}
    </div>
  )
}
