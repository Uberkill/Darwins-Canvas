import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { useUIStore } from '../store/useUIStore'
import { digestWorld, MAX_CLUSTERS } from '../utils/worldDigest'
import { audio } from '../engine/audioEngine'
import './EcosystemBadges.css'

type OpenBadge = 'creatures' | 'diversity' | null

/** Re-renders once a second while a popover is open so its numbers stay live. */
function useWorldTick(active: boolean): void {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [active])
}

interface Props {
  creatureCount: number
}

/**
 * The two HUD badges over the terrarium. Both are buttons now: the creature
 * count opens a roster you can pick from, and the diversity grade explains
 * what it measures instead of showing an unexplained letter.
 */
export function EcosystemBadges({ creatureCount }: Props) {
  const [open, setOpen] = useState<OpenBadge>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  useWorldTick(open !== null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(null)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  const toggle = (badge: Exclude<OpenBadge, null>) => {
    audio.playUIClick()
    setOpen((current) => (current === badge ? null : badge))
  }

  const creatures = worldRef.current.creatures
  const digest = digestWorld(creatures)

  return (
    <div className="eco-badges" ref={wrapRef}>
      {creatureCount > 0 && (
        <div className="eco-badge-wrap">
          <button
            type="button"
            className="creature-badge"
            aria-expanded={open === 'creatures'}
            aria-haspopup="dialog"
            onClick={() => toggle('creatures')}
          >
            {creatureCount} {creatureCount === 1 ? 'creature' : 'creatures'}
          </button>

          {open === 'creatures' && (
            <div className="eco-popover" role="dialog" aria-label="Living creatures">
              <div className="eco-popover-header">
                <span>Living creatures</span>
                <button type="button" className="eco-popover-close" onClick={() => setOpen(null)} aria-label="Close creature list">
                  <X size={16} />
                </button>
              </div>
              <div className="eco-roster">
                {creatures.map((creature) => (
                  <button
                    key={creature.id}
                    type="button"
                    className="eco-roster-row"
                    onClick={() => {
                      useUIStore.getState().setSelectedCreatureId(creature.id)
                      setOpen(null)
                    }}
                  >
                    <span className={`eco-roster-dot ${creature.diet.toLowerCase()}`} aria-hidden="true" />
                    <span className="eco-roster-name">{creature.name}</span>
                    <span className="eco-roster-meta">
                      Lv {creature.level} · {creature.size.toLowerCase()} {creature.movement.toLowerCase()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {creatureCount > 0 && (
        <div className="eco-badge-wrap">
          <button
            type="button"
            className="ecosystem-grade-badge"
            aria-expanded={open === 'diversity'}
            aria-haspopup="dialog"
            onClick={() => toggle('diversity')}
          >
            <span className={`grade-disc grade-${digest.grade.toLowerCase()}`}>{digest.grade}</span>
            <span className="grade-text">Diversity</span>
          </button>

          {open === 'diversity' && (
            <div className="eco-popover" role="dialog" aria-label="Diversity explained">
              <div className="eco-popover-header">
                <span>Diversity</span>
                <button type="button" className="eco-popover-close" onClick={() => setOpen(null)} aria-label="Close diversity help">
                  <X size={16} />
                </button>
              </div>

              <div className="eco-diversity-grade">
                <span className={`grade-disc grade-${digest.grade.toLowerCase()}`}>{digest.grade}</span>
                <span>Variety score {digest.biodiversity.toFixed(2)}</span>
              </div>

              <p className="eco-popover-copy">
                Grades how evenly your creatures spread across the {MAX_CLUSTERS} possible
                diet × movement × size combinations. Right now you fill {digest.clusters} of {MAX_CLUSTERS}.
              </p>

              <div className="eco-diet-row">
                <span className="eco-diet herbivore">{digest.herbivores} herbivores</span>
                <span className="eco-diet omnivore">{digest.omnivores} omnivores</span>
                <span className="eco-diet carnivore">{digest.carnivores} carnivores</span>
              </div>

              <ul className="eco-scale" aria-label="Grade scale">
                <li><strong>S</strong> 2.5+</li>
                <li><strong>A</strong> 2.0+</li>
                <li><strong>B</strong> 1.5+</li>
                <li><strong>C</strong> 0.7+</li>
                <li><strong>D</strong> below</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
