import { useEffect, useRef, useState } from 'react'
import { Crown, X } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { findBoss } from '../utils/bossUtils'
import { pushJournal } from '../engine/journal'
import { useRewardsStore } from '../features/rewards/useRewardsStore'
import { BOSS_DEFEAT_REWARD } from '../features/rewards/rewardsConfig'
import { useUIStore } from '../store/useUIStore'
import './BossHUD.css'

interface BossSnapshot {
  id: string
  name: string
  level: number
  health: number
  maxHealth: number
}

/**
 * Watches the strongest living boss: its name, level and health, a button to
 * follow it with the camera, and the payoff when it falls (a journal entry and
 * a one-time reward).
 */
export function BossHUD() {
  const [boss, setBoss] = useState<BossSnapshot | null>(null)
  const [dismissedId, setDismissedId] = useState<string | null>(null)
  const lastBossRef = useRef<BossSnapshot | null>(null)

  useEffect(() => {
    const poll = () => {
      const found = findBoss(worldRef.current)
      const previous = lastBossRef.current

      // The boss we were watching vanished: it fell.
      if (previous && !worldRef.current.creatures.some((c) => c.id === previous.id)) {
        pushJournal(worldRef.current, {
          type: 'MILESTONE',
          textKey: 'bossFell',
          data: { name: previous.name },
        })
        void useRewardsStore.getState().awardOnce(`boss:${previous.id}`, BOSS_DEFEAT_REWARD)
      }

      const next = found
        ? { id: found.id, name: found.name, level: found.level, health: found.health, maxHealth: found.maxHealth }
        : null
      lastBossRef.current = next
      setBoss(next)
    }

    poll()
    const interval = setInterval(poll, 1000)
    return () => clearInterval(interval)
  }, [])

  if (!boss || dismissedId === boss.id) return null

  const percent = Math.max(0, Math.min(100, Math.round((boss.health / boss.maxHealth) * 100)))

  return (
    <div className="boss-hud" role="status">
      <span className="boss-hud-icon"><Crown size={16} /></span>
      <span className="boss-hud-name">{boss.name}</span>
      <span className="boss-hud-level">Lv {boss.level}</span>
      <div className="boss-hud-bar" aria-hidden="true">
        <div className="boss-hud-fill" style={{ width: `${percent}%` }} />
      </div>
      <button
        className="boss-hud-watch"
        onClick={() => {
          const ui = useUIStore.getState()
          ui.setSelectedCreatureId(boss.id)
          ui.setCameraMode('TRACKING')
          ui.setTargetZoom(3.0)
        }}
      >
        Watch
      </button>
      <button
        className="boss-hud-close"
        aria-label="Dismiss boss alert"
        onClick={() => setDismissedId(boss.id)}
      >
        <X size={14} />
      </button>
    </div>
  )
}
