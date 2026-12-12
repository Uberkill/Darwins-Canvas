import React from 'react'
import { MousePointer2, Zap, Heart, Leaf, Magnet, Hand, Copy, Trees, Flower2 } from 'lucide-react'
import { audio } from '../engine/audioEngine'
import type { GodTool } from '../types'
import './GodToolbar.css'
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useRewardsStore } from '../features/rewards/useRewardsStore';
import { isGodToolUnlocked } from '../features/research/researchEffects';

const TOOLS: { id: GodTool; icon: React.ReactNode; tooltip: string }[] = [
  { id: 'POINTER', icon: <MousePointer2 size={24} />, tooltip: 'Pointer (1)' },
  { id: 'GRAB', icon: <Hand size={24} />, tooltip: 'Grab (2)' },
  { id: 'SMITE', icon: <Zap size={24} />, tooltip: 'Smite (3)' },
  { id: 'HEAL', icon: <Heart size={24} />, tooltip: 'Heal (4)' },
  { id: 'FEED', icon: <Leaf size={24} />, tooltip: 'Feed (5)' },
  { id: 'LURE', icon: <Magnet size={24} />, tooltip: 'Lure (6)' },
  { id: 'CLONE', icon: <Copy size={24} />, tooltip: 'Clone (7)' },
  { id: 'THICKET', icon: <Trees size={24} />, tooltip: 'Thicket (8)' },
  { id: 'BLOOM', icon: <Flower2 size={24} />, tooltip: 'Bloom (9)' },
]

export function GodToolbar() {
  const activeTool = useUIStore((s) => s.activeTool)
  const setActiveTool = useUIStore((s) => s.setActiveTool)
  const clearQueue = useEngineStore((s) => s.clearQueue)
  const unlocks = useRewardsStore((s) => s.unlocks)
  const visibleTools = TOOLS.filter((tool) => isGodToolUnlocked(tool.id, unlocks))

  return (
    <div 
      className="god-toolbar"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
    >
      {visibleTools.map((tool) => (
        <button
          key={tool.id}
          className={`god-tool-btn ${activeTool === tool.id ? 'active' : ''}`}
          aria-label={tool.tooltip}
          onClick={() => {
            audio.playUIClick()
            setActiveTool(tool.id)
            clearQueue()
          }}
        >
          {tool.icon}
          <span className="god-tooltip">{tool.tooltip}</span>
        </button>
      ))}
    </div>
  )
}
