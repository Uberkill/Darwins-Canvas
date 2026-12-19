import { useEffect, useState } from 'react'
import type { Clan, ClanStockpile, Structure, StructureType } from '../../types'
import { worldRef } from '../../engine/worldRef'
import { blessSettlement, BLESSING_COST, BUILD_ORDER, settlementStage, STRUCTURE_DEFS } from '../../engine/settlements'
import { contestedClanIds } from '../../engine/claims'
import './SettlementPanel.css'

const STAGE_LADDER = ['Wanderers', 'Camp', 'Settlement', 'Village', 'Town', 'City-state'] as const

interface SettlementRow {
  clan: Clan
  members: number
  workers: number
  stage: { level: number; label: string }
  stockpile: ClanStockpile
  devotion: number
  contested: boolean
  structures: Partial<Record<StructureType, Structure>>
  next?: StructureType
}

function readSettlements(): SettlementRow[] {
  const world = worldRef.current
  const structures = world.structures ?? []

  const members = new Map<string, number>()
  for (const creature of world.creatures) {
    if (!creature.clanId) continue
    members.set(creature.clanId, (members.get(creature.clanId) ?? 0) + 1)
  }
  const contested = contestedClanIds(world)

  const workers = new Map<string, number>()
  const siteClan = new Map(structures.map((structure) => [structure.id, structure.clanId]))
  for (const order of world.scratchpad.workOrders?.values() ?? []) {
    const clanId = siteClan.get(order.structureId)
    if (!clanId) continue
    workers.set(clanId, (workers.get(clanId) ?? 0) + 1)
  }

  return (world.clans ?? [])
    .filter((clan) => clan.extinctAt === undefined)
    .map((clan) => {
      const mine = structures.filter((structure) => structure.clanId === clan.id)
      const byType: Partial<Record<StructureType, Structure>> = {}
      for (const structure of mine) {
        const held = byType[structure.type]
        if (!held || structure.progress > held.progress) byType[structure.type] = structure
      }
      return {
        clan,
        members: members.get(clan.id) ?? 0,
        workers: workers.get(clan.id) ?? 0,
        stage: settlementStage(mine),
        stockpile: clan.stockpile ?? { wood: 0, stone: 0 },
        devotion: Math.floor(clan.devotion ?? 0),
        contested: contested.has(clan.id),
        structures: byType,
        next: BUILD_ORDER.find((type) => !byType[type]),
      }
    })
    .sort((a, b) => b.stage.level - a.stage.level || b.members - a.members || a.clan.name.localeCompare(b.clan.name))
}

function slotState(structure: Structure | undefined): 'built' | 'building' | 'empty' {
  if (!structure) return 'empty'
  return structure.progress >= 1 ? 'built' : 'building'
}

/**
 * SettlementPanel - the civilization HUD in the pause menu.
 *
 * One card per living clan: the derived stage, the five-building ladder with
 * live construction progress, the nest stockpile and what the clan builds
 * next. Reads worldRef at 1 Hz; nothing here is stored.
 */
export function SettlementPanel() {
  const [rows, setRows] = useState<SettlementRow[]>(readSettlements)

  useEffect(() => {
    const interval = setInterval(() => setRows(readSettlements()), 1000)
    return () => clearInterval(interval)
  }, [])

  const bless = (clanId: string) => {
    blessSettlement(worldRef.current, clanId)
    setRows(readSettlements())
  }

  const pool = worldRef.current.devotion
  const leading = rows.reduce((max, row) => Math.max(max, row.stage.level), 0)
  const settlements = rows.filter((row) => row.stage.level > 0).length
  const built = rows.reduce((sum, row) =>
    sum + BUILD_ORDER.filter((type) => slotState(row.structures[type]) === 'built').length, 0)

  return (
    <div className="settlement-panel">
      <div className="settlement-summary" role="status" aria-label="Settlement counts">
        {settlements} settlement{settlements === 1 ? '' : 's'} - {built} structure{built === 1 ? '' : 's'}
      </div>

      <div
        className="settlement-devotion"
        aria-label={`Faith ${pool.faith}, Fear ${pool.fear}`}
      >
        <span className="settlement-devotion-item faith">Faith {pool.faith}</span>
        <span className="settlement-devotion-item fear">Fear {pool.fear}</span>
      </div>

      <div
        className="settlement-ladder"
        aria-label={`Civilization ladder, leading stage ${STAGE_LADDER[leading]}`}
      >
        {STAGE_LADDER.map((label, level) => (
          <span
            key={label}
            className={`settlement-rung ${level === leading ? 'current' : level < leading ? 'past' : ''}`}
          >
            {label}
          </span>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="settlement-empty">No clans yet - creatures found them as they spawn.</p>
      ) : (
        <ul className="settlement-list" tabIndex={0} aria-label="Settlement clans">
          {rows.map(({ clan, members, workers, stage, stockpile, devotion, contested, structures, next }) => (
            <li key={clan.id} className="settlement-card">
              <div className="settlement-head">
                <span className="settlement-dot" style={{ background: clan.color }} aria-hidden="true" />
                <span className="settlement-name">{clan.name}</span>
                <span className="settlement-stage" aria-label={`Stage ${stage.label}`}>{stage.label}</span>
                {contested && (
                  <span className="settlement-contested" aria-label="Contested territory">Contested</span>
                )}
              </div>

              <span className="settlement-meta">
                {members} member{members === 1 ? '' : 's'}
                {workers > 0 ? ` - ${workers} working` : ''}
              </span>

              <div className="settlement-slots">
                {BUILD_ORDER.map((type) => {
                  const structure = structures[type]
                  const state = slotState(structure)
                  const name = STRUCTURE_DEFS[type].name
                  const healthPct = structure ? Math.round((structure.health / structure.maxHealth) * 100) : 100
                  const damaged = state === 'built' && healthPct < 100
                  return (
                    <span
                      key={type}
                      className={`settlement-slot ${state} ${damaged ? 'damaged' : ''}`}
                      aria-label={`${name}: ${state}${damaged ? ` (${healthPct}% health)` : ''}`}
                    >
                      {name}
                      {state === 'building' && (
                        <span className="settlement-slot-bar" aria-hidden="true">
                          <span style={{ width: `${Math.round((structure?.progress ?? 0) * 100)}%` }} />
                        </span>
                      )}
                      {damaged && (
                        <span className="settlement-slot-bar damaged" aria-hidden="true">
                          <span style={{ width: `${healthPct}%` }} />
                        </span>
                      )}
                    </span>
                  )
                })}
              </div>

              {stage.level > 0 && (
                <button
                  className="settlement-bless"
                  onClick={() => bless(clan.id)}
                  disabled={pool.faith < BLESSING_COST}
                  aria-label={`Bless ${clan.name}`}
                >
                  Bless ({BLESSING_COST} faith)
                </button>
              )}

              <div className="settlement-foot">
                <span className="settlement-next">
                  {next ? `Next: ${STRUCTURE_DEFS[next].name}` : 'All buildings complete'}
                </span>
                <span
                  className="settlement-stock"
                  aria-label={`Stockpile: ${stockpile.wood} wood, ${stockpile.stone} stone`}
                >
                  Wood {stockpile.wood} - Stone {stockpile.stone}
                </span>
                {devotion > 0 && (
                  <span className="settlement-devotion-chip" aria-label={`Devotion: ${devotion}`}>
                    Devotion {devotion}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="settlement-hint">
        Workers gather plants and rock, haul materials to the site, and bank the surplus at the nest.
      </p>
    </div>
  )
}
