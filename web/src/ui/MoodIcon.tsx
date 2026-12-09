import { Flame, AlertTriangle, Moon, Smile, Meh, Search, Heart, HeartCrack, PartyPopper } from 'lucide-react'
import type { MoodType } from '../types'

interface MoodIconProps {
  mood: MoodType
  size?: number
}

/**
 * Single source of truth for how a creature mood is displayed.
 * Every mood the engine can set must have an icon here; the HoverOverlay and
 * the CreatureInspector both render this so they can never drift apart.
 */
export function MoodIcon({ mood, size = 16 }: MoodIconProps) {
  switch (mood) {
    case 'HAPPY': return <Smile size={size} color="#2ecc71" />
    case 'SCARED': return <AlertTriangle size={size} color="#f1c40f" />
    case 'HUNGRY': return <Search size={size} color="#3498db" />
    case 'SLEEPY': return <Moon size={size} color="#9b59b6" />
    case 'ANGRY': return <Flame size={size} color="#e74c3c" />
    case 'JOY': return <PartyPopper size={size} color="#ff6b9e" />
    case 'LOVE': return <Heart size={size} color="#e056a0" />
    case 'GRIEF': return <HeartCrack size={size} color="#8f7b6e" />
    default: return <Meh size={size} color="#ccc" />
  }
}
