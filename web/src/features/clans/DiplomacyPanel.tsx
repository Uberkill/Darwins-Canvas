import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { audio } from '../../engine/audioEngine'
import {
  brokerPeace, canBrokerPeace, canGift, canIncite, diplomacyPairs, giftClan, inciteClan,
  GIFT_AMOUNT, GIFT_COST, INCITE_AMOUNT, INCITE_COST, PEACE_COST,
} from '../../engine/diplomacy'
import type { Stance } from '../../engine/relations'
import { usePlainCopy } from '../../utils/plainCopy'
import './DiplomacyPanel.css'

const STANCE_LABELS: Record<Stance, { normal: string; simple: string }> = {
  WAR: { normal: 'War', simple: 'Fighting' },
  WARY: { normal: 'Wary', simple: 'Unsure' },
  NEUTRAL: { normal: 'Neutral', simple: 'Just met' },
  FRIENDLY: { normal: 'Friendly', simple: 'Friends' },
  ALLY: { normal: 'Ally', simple: 'Close friends' },
}

/**
 * DiplomacyPanel - the god's hand on clan politics.
 *
 * Reads worldRef at 1 Hz like the other panels; each action spends the world's
 * devotion through the engine, then forces a re-read.
 */
export function DiplomacyPanel() {
  const [, setTick] = useState(0)
  const plain = usePlainCopy()
  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  const world = worldRef.current
  const pairs = diplomacyPairs(world)
  if (pairs.length === 0) return null
  const pool = world.devotion ?? { faith: 0, fear: 0 }

  const run = (action: () => boolean) => {
    if (action()) {
      audio.playUIPop()
      setTick((tick) => tick + 1)
    }
  }

  return (
    <section className="diplomacy-panel" aria-label="Divine diplomacy">
      <div className="diplomacy-head">
        <h3 className="diplomacy-title">{plain('Diplomacy', 'Clan friendships')}</h3>
        <span className="diplomacy-pool" aria-label={`Faith ${pool.faith}, Fear ${pool.fear}`}>
          <span className="diplomacy-pool-item faith">Faith {pool.faith}</span>
          <span className="diplomacy-pool-item fear">Fear {pool.fear}</span>
        </span>
      </div>

      <ul className="diplomacy-list">
        {pairs.map(({ a, b, value, stance }) => (
          <li key={`${a.id}|${b.id}`} className="diplomacy-row">
            <span className="diplomacy-pair">
              <span className="diplomacy-clan">{a.name}</span>
              <span className={`diplomacy-stance ${stance.toLowerCase()}`}>
                {plain(STANCE_LABELS[stance].normal, STANCE_LABELS[stance].simple)} {value > 0 ? '+' : ''}{Math.round(value)}
              </span>
              <span className="diplomacy-clan">{b.name}</span>
            </span>
            <span className="diplomacy-actions">
              <button
                className="diplomacy-btn gift"
                disabled={!canGift(world, a.id, b.id)}
                onClick={() => run(() => giftClan(world, a.id, b.id))}
              >
                {plain('Gift', 'Give a gift')} +{GIFT_AMOUNT} - {GIFT_COST} faith
              </button>
              <button
                className="diplomacy-btn incite"
                disabled={!canIncite(world, a.id, b.id)}
                onClick={() => run(() => inciteClan(world, a.id, b.id))}
              >
                {plain('Incite', 'Start a fight')} {INCITE_AMOUNT} - {INCITE_COST} fear
              </button>
              {stance === 'WAR' && (
                <button
                  className="diplomacy-btn peace"
                  disabled={!canBrokerPeace(world, a.id, b.id)}
                  onClick={() => run(() => brokerPeace(world, a.id, b.id))}
                >
                  {plain('Peace', 'Make peace')} - {PEACE_COST} faith
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
