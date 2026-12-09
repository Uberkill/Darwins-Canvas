import { useEffect, useRef, useState } from 'react'
import { Lightbulb, X, Crosshair } from 'lucide-react'
import { worldRef } from '../../engine/worldRef'
import { digestWorld } from '../../utils/worldDigest'
import { pickDirectorPrompt, type DirectorCandidate } from '../../utils/director'
import { useUIStore } from '../../store/useUIStore'
import './DirectorPrompt.css'

interface Props {
  isPlaying: boolean
}

/**
 * The Director: surfaces one situational tip at a time, rate-limited per
 * prompt id. Advisory only - it never pauses or penalizes the player.
 */
export function DirectorPrompt({ isPlaying }: Props) {
  const [prompt, setPrompt] = useState<DirectorCandidate | null>(null)
  const cooldowns = useRef<Record<string, number>>({})

  useEffect(() => {
    if (!isPlaying) {
      setPrompt(null)
      return
    }
    const interval = setInterval(() => {
      const world = worldRef.current
      const picked = pickDirectorPrompt({
        creatures: world.creatures,
        digest: digestWorld(world.creatures),
        weather: world.weather,
        time: world.totalTime,
        cooldowns: cooldowns.current,
      })
      if (!picked) return
      cooldowns.current[picked.id] = world.totalTime + picked.cooldownSeconds
      setPrompt(picked)
    }, 1000)
    return () => clearInterval(interval)
  }, [isPlaying])

  // Auto-dismiss so the HUD never clutters up.
  useEffect(() => {
    if (!prompt) return
    const timer = setTimeout(() => setPrompt(null), 10000)
    return () => clearTimeout(timer)
  }, [prompt])

  if (!isPlaying || !prompt) return null

  const focusCreature = () => {
    if (!prompt.creatureId) return
    const alive = worldRef.current.creatures.some((creature) => creature.id === prompt.creatureId)
    if (!alive) return
    const ui = useUIStore.getState()
    ui.setSelectedCreatureId(prompt.creatureId)
    ui.setCameraMode('TRACKING')
    setPrompt(null)
  }

  return (
    <div className="director-prompt" role="status">
      <span className="director-prompt-icon"><Lightbulb size={18} /></span>
      <span className="director-prompt-text">{prompt.text}</span>
      {prompt.creatureId && (
        <button
          className="director-prompt-action"
          onClick={focusCreature}
          aria-label="Find this creature"
        >
          <Crosshair size={16} />
        </button>
      )}
      <button
        className="director-prompt-close"
        onClick={() => setPrompt(null)}
        aria-label="Dismiss tip"
      >
        <X size={16} />
      </button>
    </div>
  )
}
