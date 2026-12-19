import React, { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { worldRef } from '../engine/worldRef'
import { useUIStore } from '../store/useUIStore'
import { getClan } from '../engine/clans'
import { nextStageNeeds, settlementStage, STRUCTURE_DEFS } from '../engine/settlements'
import type { Structure } from '../types'
import './CreatureInspector.css'
import './StructureInspector.css'

/**
 * StructureInspector - what a clicked building is: whose it is, how its clan
 * stands and what it cost. Polls at ~7 Hz like the creature inspector; the
 * terrarium itself keeps running.
 */
export const StructureInspector: React.FC = () => {
  const selectedStructureId = useUIStore((s) => s.selectedStructureId)
  const setSelectedStructureId = useUIStore((s) => s.setSelectedStructureId)
  const [structure, setStructure] = useState<Structure | null>(null)

  useEffect(() => {
    if (!selectedStructureId) {
      setStructure(null)
      return
    }
    let active = true
    const poll = () => {
      if (!active) return
      const found = (worldRef.current.structures ?? []).find((entry) => entry.id === selectedStructureId)
      if (found) {
        setStructure({ ...found })
      } else {
        setStructure(null)
        setSelectedStructureId(null)
      }
    }
    poll()
    const interval = setInterval(poll, 150)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [selectedStructureId, setSelectedStructureId])

  if (!structure) return null

  const world = worldRef.current
  const clan = getClan(world, structure.clanId)
  const clanStructures = (world.structures ?? []).filter((entry) => entry.clanId === structure.clanId)
  const stage = settlementStage(clanStructures)
  const needs = nextStageNeeds(clanStructures)
  const members = world.creatures.filter((creature) => creature.clanId === structure.clanId).length
  const def = STRUCTURE_DEFS[structure.type]
  const healthPct = Math.max(0, Math.min(100, (structure.health / structure.maxHealth) * 100))

  return (
    <div className="inspector-panel structure-inspector">
      <div className="inspector-header">
        <div className="inspector-title">{def.name}</div>
        <button
          className="structure-close-btn"
          onClick={() => setSelectedStructureId(null)}
          aria-label="Close structure details"
        >
          <X size={18} />
        </button>
      </div>

      {clan ? (
        <div className="structure-clan">
          <span className="structure-clan-dot" style={{ background: clan.color }} aria-hidden="true" />
          <span className="structure-clan-name">{clan.name}</span>
          {clan.tradition && <span className="structure-clan-tradition">{clan.tradition.toLowerCase()}</span>}
        </div>
      ) : (
        <div className="structure-clan-name">No clan</div>
      )}

      <div className="structure-line">
        <strong>{stage.label}</strong> - {members} member{members === 1 ? '' : 's'}
      </div>
      {needs.length > 0 && (
        <div className="structure-line muted">
          Next: {needs.map((type) => STRUCTURE_DEFS[type].name).join(', ')}
        </div>
      )}

      {structure.progress < 1 ? (
        <>
          <div className="structure-line">Building - {Math.round(structure.progress * 100)}%</div>
          <div className="structure-bar">
            <span className="progress" style={{ width: `${structure.progress * 100}%` }} />
          </div>
          <div className="structure-line muted">
            Wood {Math.floor(structure.wood)}/{def.woodCost}
            {def.stoneCost > 0 ? ` - Stone ${Math.floor(structure.stone ?? 0)}/${def.stoneCost}` : ''}
          </div>
        </>
      ) : (
        <>
          <div className="structure-line">Health - {Math.ceil(structure.health)}/{Math.round(structure.maxHealth)}</div>
          <div className="structure-bar">
            <span className="health" style={{ width: `${healthPct}%` }} />
          </div>
        </>
      )}

      {clan?.stockpile && (
        <div className="structure-line muted">
          Stores: {Math.floor(clan.stockpile.wood)} wood - {Math.floor(clan.stockpile.stone)} stone
        </div>
      )}
    </div>
  )
}
