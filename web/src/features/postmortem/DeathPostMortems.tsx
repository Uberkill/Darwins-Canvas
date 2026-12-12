import { useEffect, useRef, useState } from 'react'
import { Droplets, HeartCrack, Hourglass, Skull, Swords, X } from 'lucide-react'
import type { JournalEntry } from '../../types'
import { worldRef } from '../../engine/worldRef'
import './DeathPostMortems.css'

/**
 * DeathPostMortems - a short "why it died" toast per death.
 *
 * It reads the journal instead of hooking the simulation: every death already
 * writes a typed entry (starved, old age, drowned, hunted, perished), so the
 * toast needs no engine changes and works for kills resolved in collision too.
 */
type CauseIcon = 'starved' | 'old' | 'drowned' | 'hunted' | 'perished'

interface DeathNotice {
  id: number
  title: string
  detail: string
  icon: CauseIcon
}

const MAX_QUEUE = 4
const TOAST_MS = 4500

const ICONS: Record<CauseIcon, React.ReactNode> = {
  starved: <HeartCrack size={22} />,
  old: <Hourglass size={22} />,
  drowned: <Droplets size={22} />,
  hunted: <Swords size={22} />,
  perished: <Skull size={22} />,
}

function noticeFor(entry: JournalEntry): Omit<DeathNotice, 'id'> | null {
  const name = String(entry.data?.name ?? 'A creature')
  switch (entry.textKey) {
    case 'starved':
      return { title: `${name} starved`, detail: 'No food left. Plant more, or thin the population.', icon: 'starved' }
    case 'oldAge':
      return { title: `${name} died of old age`, detail: 'A full lifespan - its genes live on in its offspring.', icon: 'old' }
    case 'drowned':
      return { title: `${name} drowned`, detail: 'Crawlers and pacers cannot cross water. Hoppers can.', icon: 'drowned' }
    case 'kill':
      return {
        title: `${String(entry.data?.prey ?? 'A creature')} was hunted`,
        detail: `By ${String(entry.data?.predator ?? 'a predator')}.`,
        icon: 'hunted',
      }
    case 'perished':
      return { title: `${name} perished`, detail: 'Injury or exposure ended its life.', icon: 'perished' }
    default:
      return null
  }
}

export function DeathPostMortems() {
  const [queue, setQueue] = useState<DeathNotice[]>([])
  const seen = useRef(new WeakSet<JournalEntry>())
  const nextId = useRef(1)

  useEffect(() => {
    // Only entries written after mount are news: an opened save replays its
    // whole journal, and none of those deaths just happened.
    for (const entry of worldRef.current.journal ?? []) seen.current.add(entry)

    const interval = setInterval(() => {
      const fresh: DeathNotice[] = []
      for (const entry of worldRef.current.journal ?? []) {
        if (seen.current.has(entry)) continue
        seen.current.add(entry)
        const notice = noticeFor(entry)
        if (notice) fresh.push({ ...notice, id: nextId.current++ })
      }
      if (fresh.length > 0) {
        setQueue((current) => [...current, ...fresh].slice(-MAX_QUEUE))
      }
    }, 500)
    return () => clearInterval(interval)
  }, [])

  const current = queue[0]
  useEffect(() => {
    if (!current) return
    const timer = setTimeout(() => setQueue((rest) => rest.slice(1)), TOAST_MS)
    return () => clearTimeout(timer)
  }, [current])

  if (!current) return null

  return (
    <div className="death-toast" role="status">
      <div className={`death-toast-icon ${current.icon}`}>{ICONS[current.icon]}</div>
      <div className="death-toast-body">
        <div className="death-toast-title">{current.title}</div>
        <div className="death-toast-desc">{current.detail}</div>
      </div>
      <button
        className="death-toast-close"
        onClick={() => setQueue((rest) => rest.slice(1))}
        aria-label="Dismiss post-mortem"
      >
        <X size={18} />
      </button>
    </div>
  )
}
