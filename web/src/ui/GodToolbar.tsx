import React, { useEffect, useState } from 'react'
import { MousePointer2, Zap, Heart, Leaf, Magnet, Hand, Copy, Trees, Flower2, Sparkles, Skull } from 'lucide-react'
import { audio } from '../engine/audioEngine'
import type { GodTool } from '../types'
import './GodToolbar.css'
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useRewardsStore } from '../features/rewards/useRewardsStore';
import { isGodToolUnlocked } from '../features/research/researchEffects';
import { GOD_TOOL_COSTS, GOD_TOOL_LABELS, GOD_TOOL_ORDER } from '../constants/godTools';
import { worldRef } from '../engine/worldRef';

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
  BLESS: <Sparkles size={24} />,
  DREAD: <Skull size={24} />,
}

export function GodToolbar() {
  const activeTool = useUIStore((s) => s.activeTool)
  const setActiveTool = useUIStore((s) => s.setActiveTool)
  const clearQueue = useEngineStore((s) => s.clearQueue)
  const unlocks = useRewardsStore((s) => s.unlocks)
  const visibleTools = GOD_TOOL_ORDER.filter((tool) => isGodToolUnlocked(tool, unlocks))

  // worldRef is not reactive: a 1 Hz read keeps the devotion meter honest
  // without re-rendering the HUD every frame.
  const [devotion, setDevotion] = useState(() => ({ ...worldRef.current.devotion }))
  useEffect(() => {
    const interval = setInterval(() => setDevotion({ ...worldRef.current.devotion }), 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div 
      className="god-toolbar"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
    >
      <div
        className="god-devotion"
        aria-label={`Faith ${devotion.faith}, Fear ${devotion.fear}`}
      >
        <span className="god-devotion-item faith">Faith {devotion.faith}</span>
        <span className="god-devotion-item fear">Fear {devotion.fear}</span>
      </div>
      {visibleTools.map((tool) => {
        const cost = GOD_TOOL_COSTS[tool]
        const affordable = !cost || devotion[cost.resource] >= cost.amount
        const hotkey = GOD_TOOL_ORDER.indexOf(tool) + 1
        const tooltip = `${GOD_TOOL_LABELS[tool]}${cost ? ` - ${cost.amount} ${cost.resource}` : ''}${hotkey <= 9 ? ` (${hotkey})` : ''}`
        return (
          <button
            key={tool}
            className={`god-tool-btn ${activeTool === tool ? 'active' : ''}`}
            aria-label={tooltip}
            disabled={!affordable}
            onClick={() => {
              audio.playUIClick()
              setActiveTool(tool)
              clearQueue()
            }}
          >
            {TOOL_ICONS[tool]}
            {cost && <span className="god-tool-cost" aria-hidden="true">{cost.amount}</span>}
            <span className="god-tooltip">{tooltip}</span>
          </button>
        )
      })}
    </div>
  )
}
