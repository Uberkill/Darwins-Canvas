import { useEffect, useRef, useState } from 'react'
import { Handshake, ShieldX, Swords, X } from 'lucide-react'
import type { JournalEntry } from '../../types'
import { worldRef } from '../../engine/worldRef'
import './WarBanner.css'

/**
 * WarBanner - a short toast for war news: a war declared, a peace made, a
 * stronghold fallen.
 *
 * Reads the journal like the death post-mortems: relations.ts and war.ts
 * already write typed entries, so no engine hook is needed - and wars started
 * by raids, kills or the player's own incitement all read the same.
 */
type WarIcon = 'war' | 'peace' | 'siege'

interface WarNotice {
  id: number
  title: string
  detail: string
  icon: WarIcon
}

const MAX_QUEUE = 3
const TOAST_MS = 5000

const ICONS: Record<WarIcon, React.ReactNode> = {
  war: <Swords size={22} />,
  peace: <Handshake size={22} />,
  siege: <ShieldX size={22} />,
}

function noticeFor(entry: JournalEntry): Omit<WarNotice, 'id'> | null {
  switch (entry.textKey) {
    case 'warDeclared':
      return {
        title: `War: ${String(entry.data?.a ?? 'a clan')} against ${String(entry.data?.b ?? 'a clan')}`,
        detail: 'War parties march on each other’s settlements. Exhaustion ends it.',
        icon: 'war',
      }
    case 'warEnded':
      return {
        title: `Peace: ${String(entry.data?.a ?? 'a clan')} and ${String(entry.data?.b ?? 'a clan')}`,
        detail: 'Both sides were exhausted. The truce is uneasy.',
        icon: 'peace',
      }
    case 'structureSieged':
      return {
        title: `${String(entry.data?.clan ?? 'A clan')} lost its ${String(entry.data?.structure ?? 'building')}`,
        detail: 'A war party battered it down.',
        icon: 'siege',
      }
    default:
      return null
  }
}

export function WarBanner() {
  const [queue, setQueue] = useState<WarNotice[]>([])
  const seen = useRef(new WeakSet<JournalEntry>())
  const nextId = useRef(1)

  useEffect(() => {
    // Only entries written after mount are news: an opened save replays its
    // whole journal, and none of those wars just happened.
    for (const entry of worldRef.current.journal ?? []) seen.current.add(entry)

    const interval = setInterval(() => {
      const fresh: WarNotice[] = []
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
    <div className={`war-toast ${current.icon}`} role="status">
      <div className={`war-toast-icon ${current.icon}`}>{ICONS[current.icon]}</div>
      <div className="war-toast-body">
        <div className="war-toast-title">{current.title}</div>
        <div className="war-toast-desc">{current.detail}</div>
      </div>
      <button
        className="war-toast-close"
        onClick={() => setQueue((rest) => rest.slice(1))}
        aria-label="Dismiss war notice"
      >
        <X size={18} />
      </button>
    </div>
  )
}
