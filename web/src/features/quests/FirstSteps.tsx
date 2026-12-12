import { useEffect, useRef, useState } from 'react'
import { Check, Footprints, X } from 'lucide-react'
import { worldRef } from '../../engine/worldRef'
import { useRewardsStore } from '../rewards/useRewardsStore'
import './FirstSteps.css'

/**
 * FirstSteps - the guided first session.
 *
 * Three tiny goals teach the loop (release, eat, birth) without a wall of
 * text. Each is detected from the live world, persisted locally, and the set
 * pays one reward when complete.
 */

type StepId = 'release' | 'feed' | 'birth'
type DoneMap = Record<StepId, boolean>

const STORAGE_KEY = 'darwins-canvas-first-steps'
const REWARD_KEY = 'quest:first-steps'
const REWARD_POINTS = 25

const STEPS: { id: StepId; label: string }[] = [
  { id: 'release', label: 'Release a creature' },
  { id: 'feed', label: 'Watch one eat' },
  { id: 'birth', label: 'See a birth' },
]

const EMPTY: DoneMap = { release: false, feed: false, birth: false }

function readDone(): DoneMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<DoneMap>
    return { release: !!parsed.release, feed: !!parsed.feed, birth: !!parsed.birth }
  } catch {
    return EMPTY
  }
}

function totalFoodEaten(): number {
  return worldRef.current.creatures.reduce((sum, creature) => sum + (creature.foodEaten || 0), 0)
}

export function FirstSteps() {
  const [done, setDone] = useState<DoneMap>(readDone)
  const [dismissed, setDismissed] = useState(false)
  const baseline = useRef({
    creatures: worldRef.current.creatures.length,
    food: totalFoodEaten(),
    lineage: worldRef.current.lineage?.length ?? 0,
  })
  const rewarded = useRef(false)

  useEffect(() => {
    if (rewarded.current || !STEPS.every((step) => done[step.id])) return
    rewarded.current = true
    useRewardsStore.getState().awardOnce(REWARD_KEY, REWARD_POINTS)
  }, [done])

  useEffect(() => {
    const interval = setInterval(() => {
      setDone((current) => {
        const next: DoneMap = {
          release: current.release || worldRef.current.creatures.length > baseline.current.creatures,
          feed: current.feed || totalFoodEaten() > baseline.current.food,
          birth: current.birth || (worldRef.current.lineage?.length ?? 0) > baseline.current.lineage,
        }
        if (next.release === current.release && next.feed === current.feed && next.birth === current.birth) {
          return current
        }
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch { /* storage blocked */ }
        return next
      })
    }, 500)
    return () => clearInterval(interval)
  }, [])

  const remaining = STEPS.filter((step) => !done[step.id]).length
  if (dismissed || remaining === 0) return null

  return (
    <div className="first-steps" role="status" aria-label="First steps">
      <div className="first-steps-header">
        <Footprints size={18} />
        <span>First steps</span>
        <span className="first-steps-count">{STEPS.length - remaining}/{STEPS.length}</span>
        <button className="first-steps-dismiss" onClick={() => setDismissed(true)} aria-label="Dismiss first steps">
          <X size={14} />
        </button>
      </div>
      <ul>
        {STEPS.map((step) => (
          <li key={step.id} className={done[step.id] ? 'done' : ''}>
            <span className="first-steps-check">{done[step.id] && <Check size={12} strokeWidth={4} />}</span>
            {step.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
