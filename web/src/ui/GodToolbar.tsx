import React from 'react'
import { MousePointer2, Zap, Heart, Leaf, Magnet, Hand, Copy, Trees, Flower2 } from 'lucide-react'
import { audio } from '../engine/audioEngine'
import type { GodTool } from '../types'
import './GodToolbar.css'
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useRewardsStore } from '../features/rewards/useRewardsStore';
import { isGodToolUnlocked } from '../features/research/researchEffects';
import { GOD_TOOL_LABELS, GOD_TOOL_ORDER } from '../constants/godTools';

const TOOL_ICONS: Record<GodTool, React.ReactNode> = {
  POINTER: <MousePointer2 size={24} />,
  GRAB: <Hand size={24} />,
  SMITE: <Zap size={24} />,
  HEAL: <Heart size={24} />,
  FEED: <Leaf size={24} />,
  LURE: <Magnet size={24} />,
  CLONE: <Copy size={24} />,
  THICKET: <Trees size={24} />,
  BLOOM: <Flower2 size={24} />,
}

export function GodToolbar() {
  const activeTool = useUIStore((s) => s.activeTool)
  const setActiveTool = useUIStore((s) => s.setActiveTool)
  const clearQueue = useEngineStore((s) => s.clearQueue)
  const unlocks = useRewardsStore((s) => s.unlocks)
  const visibleTools = GOD_TOOL_ORDER.filter((tool) => isGodToolUnlocked(tool, unlocks))

  return (
    <div 
      className="god-toolbar"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
    >
      {visibleTools.map((tool) => {
        const tooltip = `${GOD_TOOL_LABELS[tool]} (${GOD_TOOL_ORDER.indexOf(tool) + 1})`
        return (
          <button
            key={tool}
            className={`god-tool-btn ${activeTool === tool ? 'active' : ''}`}
            aria-label={tooltip}
            onClick={() => {
              audio.playUIClick()
              setActiveTool(tool)
              clearQueue()
            }}
          >
            {TOOL_ICONS[tool]}
            <span className="god-tooltip">{tooltip}</span>
          </button>
        )
      })}
    </div>
  )
}
