import { useMemo, useState } from 'react'
import {
  Skull, HeartCrack, Baby, ArrowUp, CloudRain, CloudLightning, Leaf, Sparkles, Hand, Hourglass,
} from 'lucide-react'
import type { JournalEntry, JournalEntryType } from '../../types'
import { worldRef } from '../../engine/worldRef'
import { formatJournalEntry } from '../../engine/journal'
import { useUIStore } from '../../store/useUIStore'
import { audio } from '../../engine/audioEngine'
import './JournalPanel.css'

type Filter = 'ALL' | 'LIFE' | 'ECOLOGY' | 'YOU'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'LIFE', label: 'Life' },
  { id: 'ECOLOGY', label: 'Ecology' },
  { id: 'YOU', label: 'You' },
]

const FILTER_TYPES: Record<Exclude<Filter, 'ALL'>, JournalEntryType[]> = {
  LIFE: ['KILL', 'STARVED', 'OLD_AGE', 'PERISHED', 'BORN', 'LEVEL_UP', 'MILESTONE'],
  ECOLOGY: ['EXTINCTION', 'IMMIGRATION', 'WEATHER', 'EVENT'],
  YOU: ['PLAYER_TOOL'],
}

function iconFor(type: JournalEntryType) {
  switch (type) {
    case 'KILL': return <Skull size={18} />
    case 'STARVED':
    case 'PERISHED': return <HeartCrack size={18} />
    case 'OLD_AGE': return <Hourglass size={18} />
    case 'BORN': return <Baby size={18} />
    case 'LEVEL_UP': return <ArrowUp size={18} />
    case 'EXTINCTION': return <Skull size={18} />
    case 'IMMIGRATION': return <Leaf size={18} />
    case 'WEATHER': return <CloudRain size={18} />
    case 'EVENT': return <CloudLightning size={18} />
    case 'MILESTONE': return <Sparkles size={18} />
    case 'PLAYER_TOOL': return <Hand size={18} />
    default: return <Sparkles size={18} />
  }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function JournalPanel() {
  const [filter, setFilter] = useState<Filter>('ALL')
  const [query, setQuery] = useState('')
  // The pause menu freezes the simulation, so a snapshot of the array is enough.
  const entries = worldRef.current.journal

  const filtered = useMemo(() => {
    const list = entries ?? []
    const needle = query.trim().toLowerCase()
    return list
      .filter((entry) => filter === 'ALL' || FILTER_TYPES[filter].includes(entry.type))
      // Search the text the player actually sees, so names, clans and event
      // words all match without a second index to keep in sync.
      .filter((entry) => !needle || formatJournalEntry(entry).toLowerCase().includes(needle))
      .slice()
      .reverse()
  }, [filter, entries, query])

  const groups = useMemo(() => {
    const byMinute = new Map<number, JournalEntry[]>()
    for (const entry of filtered) {
      const minute = Math.floor(entry.t / 60)
      const bucket = byMinute.get(minute)
      if (bucket) bucket.push(entry)
      else byMinute.set(minute, [entry])
    }
    return [...byMinute.entries()]
  }, [filtered])

  const handleEntryClick = (entry: JournalEntry) => {
    const targetId = entry.creatureIds?.find((id) =>
      worldRef.current.creatures.some((creature) => creature.id === id),
    )
    if (!targetId) return
    audio.playUIClick()
    const ui = useUIStore.getState()
    ui.setSelectedCreatureId(targetId)
    ui.setCameraMode('TRACKING')
    ui.closePauseMenu()
  }

  if (!entries || entries.length === 0) {
    return (
      <div className="journal-empty">
        Nothing has happened yet. Release a creature and watch the story write itself.
      </div>
    )
  }

  return (
    <div className="journal-panel">
      <div className="journal-filters" role="tablist" aria-label="Journal filters">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            role="tab"
            aria-selected={filter === id}
            className={`journal-filter ${filter === id ? 'active' : ''}`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        type="search"
        className="journal-search"
        placeholder="Search creatures, clans, events..."
        aria-label="Search journal entries"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      <div className="journal-entries">
        {groups.length === 0 && (
          <div className="journal-empty small">
            {query.trim()
              ? `No events match "${query.trim()}".`
              : `No ${filter.toLowerCase()} events yet.`}
          </div>
        )}
        {groups.map(([minute, items]) => (
          <section key={minute} className="journal-group">
            <h4 className="journal-minute">Minute {minute}</h4>
            {items.map((entry, index) => {
              const canFocus = entry.creatureIds?.some((id) =>
                worldRef.current.creatures.some((creature) => creature.id === id),
              )
              return (
                <button
                  key={`${entry.t}-${entry.type}-${index}`}
                  className={`journal-entry ${canFocus ? 'focusable' : ''}`}
                  onClick={() => handleEntryClick(entry)}
                  disabled={!canFocus}
                >
                  <span className={`journal-icon type-${entry.type.toLowerCase()}`}>
                    {iconFor(entry.type)}
                  </span>
                  <span className="journal-text">{formatJournalEntry(entry)}</span>
                  <span className="journal-time">{formatTime(entry.t)}</span>
                </button>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
