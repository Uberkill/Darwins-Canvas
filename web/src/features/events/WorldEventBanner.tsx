import { useEffect, useState } from 'react'
import { Flame, Biohazard, Flower2, Bird, Snowflake, Sparkles } from 'lucide-react'
import { worldRef } from '../../engine/worldRef'
import { EVENT_LABELS } from '../../engine/systems/EventSystem'
import type { WorldEventType } from '../../types'
import './WorldEventBanner.css'

type NoticeKind = 'warning' | 'active' | 'flash'

interface Notice {
  kind: NoticeKind
  type: WorldEventType
  seconds: number
}

function computeNotice(): Notice | null {
  const world = worldRef.current
  const pad = world.scratchpad

  if (pad.pendingEvent) {
    return {
      kind: 'warning',
      type: pad.pendingEvent.type,
      seconds: Math.max(0, Math.ceil(pad.pendingEvent.applyAt - world.totalTime)),
    }
  }
  if (pad.activeEvent) {
    return {
      kind: 'active',
      type: pad.activeEvent.type,
      seconds: Math.max(0, Math.ceil(pad.activeEvent.endsAt - world.totalTime)),
    }
  }
  if (pad.lastEventType && pad.lastEventAt !== undefined && world.totalTime - pad.lastEventAt < 3) {
    return { kind: 'flash', type: pad.lastEventType, seconds: 0 }
  }
  return null
}

const noticeKey = (notice: Notice | null): string =>
  notice ? `${notice.kind}|${notice.type}|${notice.seconds}` : ''

function iconFor(type: WorldEventType) {
  switch (type) {
    case 'METEOR': return <Flame size={18} />
    case 'PLAGUE': return <Biohazard size={18} />
    case 'BLOOM': return <Flower2 size={18} />
    case 'MIGRATION': return <Bird size={18} />
    case 'COLD_SNAP': return <Snowflake size={18} />
    default: return <Sparkles size={18} />
  }
}

/**
 * Shows the telegraphed warning, the active duration, or a short flash of a
 * just-applied event. Polls the transient event state at 4 Hz.
 */
export function WorldEventBanner() {
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    const tick = () => setNotice((prev) => {
      const next = computeNotice()
      return noticeKey(prev) === noticeKey(next) ? prev : next
    })
    tick()
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [])

  if (!notice) return null

  const label = EVENT_LABELS[notice.type]
  const text = notice.kind === 'warning'
    ? `${label} incoming in ${notice.seconds}s`
    : notice.kind === 'active'
      ? `${label} - ${notice.seconds}s`
      : `${label}!`

  return (
    <div className={`world-event-banner ${notice.kind}`} role="status">
      <span className="world-event-icon">{iconFor(notice.type)}</span>
      <span className="world-event-text">{text}</span>
    </div>
  )
}
