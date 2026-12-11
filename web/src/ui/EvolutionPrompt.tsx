import { useEffect, useState } from 'react'
import { Dna } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { findEvolutionCandidate } from '../utils/evolutionUtils'
import { EvolutionModal } from './EvolutionModal'
import './EvolutionPrompt.css'

/**
 * The Evolution Lab entry point: watches the world at 1 Hz for an apex creature
 * and offers to evolve it. After evolving, `hasEvolved` keeps it from nagging.
 */
export function EvolutionPrompt() {
  const [candidate, setCandidate] = useState<{ id: string; name: string } | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    const poll = () => {
      if (openId) return
      const found = findEvolutionCandidate(worldRef.current)
      setCandidate(found ? { id: found.id, name: found.name } : null)
    }
    poll()
    const interval = setInterval(poll, 1000)
    return () => clearInterval(interval)
  }, [openId])

  return (
    <>
      {candidate && !openId && (
        <div className="evolution-prompt" role="status">
          <span className="evolution-prompt-icon"><Dna size={18} /></span>
          <span className="evolution-prompt-text">{candidate.name} has reached the apex!</span>
          <button className="evolution-prompt-btn" onClick={() => setOpenId(candidate.id)}>
            Evolve
          </button>
        </div>
      )}
      {openId && (
        <EvolutionModal
          creatureId={openId}
          onClose={() => { setOpenId(null); setCandidate(null) }}
        />
      )}
    </>
  )
}
