import { useEffect, useState } from 'react'
import { worldRef } from '../engine/worldRef'
import { memberCounts } from '../engine/clans'
import { nextStageNeeds, settlementStage, STRUCTURE_DEFS } from '../engine/settlements'
import { ALLY_AT, getRelation, WAR_AT } from '../engine/relations'
import './LeadingClanBadge.css'

/**
 * LeadingClanBadge - the at-a-glance state of the dominant clan: who leads,
 * how developed it is, what it needs next, and whether it is at war.
 *
 * The leader is the living clan with the most finished structures (members
 * break ties). Reads the world at 1 Hz like the other HUD panels, and hides
 * itself on short screens where the HUD has no room.
 */
export function LeadingClanBadge() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  const world = worldRef.current
  const living = (world.clans ?? []).filter((clan) => clan.extinctAt === undefined)
  if (living.length === 0) return null

  const members = memberCounts(world)
  const structures = world.structures ?? []
  const structuresOf = (clanId: string) => structures.filter((structure) => structure.clanId === clanId)

  const lead = [...living].sort((a, b) =>
    structuresOf(b.id).length - structuresOf(a.id).length ||
    (members.get(b.id) ?? 0) - (members.get(a.id) ?? 0) ||
    a.name.localeCompare(b.name),
  )[0]

  const mine = structuresOf(lead.id)
  const stage = settlementStage(mine)
  const needs = nextStageNeeds(mine)
  const enemies = living.filter((other) => other.id !== lead.id && getRelation(world, lead.id, other.id) <= WAR_AT)
  const allies = living.filter((other) => other.id !== lead.id && getRelation(world, lead.id, other.id) >= ALLY_AT)

  const status = enemies.length > 0
    ? `at war with ${enemies.map((clan) => clan.name).join(', ')}`
    : needs.length > 0
      ? `next: ${needs.map((type) => STRUCTURE_DEFS[type].name).join(', ')}`
      : allies.length > 0
        ? `allied with ${allies.map((clan) => clan.name).join(', ')}`
        : 'at peace'

  return (
    <div className="clan-badge" role="status" aria-label="Leading clan">
      <span className="clan-badge-dot" style={{ background: lead.color }} aria-hidden="true" />
      <span className="clan-badge-name">{lead.name}</span>
      <span className="clan-badge-meta">{stage.label} - {status}</span>
    </div>
  )
}
