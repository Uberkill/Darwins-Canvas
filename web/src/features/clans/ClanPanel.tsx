import { useEffect, useState } from 'react'
import type { Clan, Creature } from '../../types'
import { worldRef } from '../../engine/worldRef'
import { CULTURE_PER_KNOWLEDGE, KNOWLEDGE, knownBy, knowledgeById } from '../../engine/culture'
import { BUILD_ORDER, nextStructureType, settlementStage, STRUCTURE_DEFS } from '../../engine/settlements'
import './ClanPanel.css'

interface ClanRow {
  clan: Clan
  members: number
  known: string[]
  structures: number
  stage: { level: number; label: string }
  buildings: string[]
  next?: string
  stockpile: { wood: number; stone: number }
  hasNest: boolean
}

function readClans(): ClanRow[] {
  const byClan = new Map<string, Creature[]>()
  for (const creature of worldRef.current.creatures) {
    if (!creature.clanId) continue
    const members = byClan.get(creature.clanId)
    if (members) members.push(creature)
    else byClan.set(creature.clanId, [creature])
  }

  const structures = worldRef.current.structures ?? []
  const rows = (worldRef.current.clans ?? []).map((clan) => {
    const members = byClan.get(clan.id) ?? []
    const mine = structures.filter((structure) => structure.clanId === clan.id)
    const nextType = nextStructureType(mine)
    return {
      clan,
      members: members.length,
      known: knownBy(members, clan),
      structures: mine.filter((structure) => structure.progress >= 1).length,
      stage: settlementStage(mine),
      buildings: BUILD_ORDER.filter((type) =>
        mine.some((structure) => structure.type === type && structure.progress >= 1))
        .map((type) => STRUCTURE_DEFS[type].name),
      next: nextType ? STRUCTURE_DEFS[nextType].name : undefined,
      stockpile: clan.stockpile ?? { wood: 0, stone: 0 },
      hasNest: mine.some((structure) => structure.type === 'NEST' && structure.progress >= 1),
    }
  })
  return rows.sort((a, b) => {
    const aLiving = a.clan.extinctAt === undefined ? 0 : 1
    const bLiving = b.clan.extinctAt === undefined ? 0 : 1
    if (aLiving !== bLiving) return aLiving - bLiving
    return b.members - a.members || a.clan.name.localeCompare(b.clan.name)
  })
}

/**
 * ClanPanel - the cultural registry in the pause menu.
 *
 * Living clans first (largest first), then faded ones. Each living row shows
 * the memes it still has living holders for and its culture progress toward
 * the next discovery, so a dark age is visible as knowledge disappearing.
 */
export function ClanPanel() {
  const [rows, setRows] = useState<ClanRow[]>(readClans)

  useEffect(() => {
    // 1 Hz: clan membership changes on a generational timescale.
    const interval = setInterval(() => setRows(readClans()), 1000)
    return () => clearInterval(interval)
  }, [])

  const living = rows.filter((row) => row.clan.extinctAt === undefined).length
  const ideas = rows.reduce((sum, row) => sum + row.known.length, 0)

  return (
    <div className="clan-panel">
      <div className="clan-panel-summary" role="status" aria-label="Clan counts">
        {living} living clan{living === 1 ? '' : 's'}
        {rows.length > living ? ` - ${rows.length - living} faded` : ''}
        {ideas > 0 ? ` - ${ideas} idea${ideas === 1 ? '' : 's'}` : ''}
      </div>

      {rows.length === 0 ? (
        <p className="clan-panel-empty">No clans yet - creatures found them as they spawn.</p>
      ) : (
        <ul className="clan-list">
          {rows.map(({ clan, members, known, structures: built, stage, buildings, next, stockpile, hasNest }) => {
            const nextAt = ((clan.discovered?.length ?? 0) + 1) * CULTURE_PER_KNOWLEDGE
            const culturePct = Math.min(100, ((clan.culture ?? 0) / nextAt) * 100)
            const complete = (clan.discovered?.length ?? 0) >= KNOWLEDGE.length
            return (
              <li key={clan.id} className={`clan-row ${clan.extinctAt === undefined ? '' : 'extinct'}`}>
                <span className="clan-dot" style={{ background: clan.color }} aria-hidden="true" />
                <div className="clan-info">
                  <span className="clan-name">{clan.name}</span>
                  <span className="clan-meta">
                    {clan.extinctAt === undefined
                      ? `${members} member${members === 1 ? '' : 's'}${built > 0 ? ` - ${built} structure${built === 1 ? '' : 's'}` : ''}`
                      : 'Faded into memory'}
                  </span>
                  {clan.extinctAt === undefined && (
                    <>
                      {stage.level > 0 && <span className="clan-stage">{stage.label}</span>}
                      {buildings.length > 0 && (
                        <span className="clan-buildings">
                          {buildings.map((name) => <span key={name} className="clan-building">{name}</span>)}
                        </span>
                      )}
                      {hasNest && (
                        <span
                          className="clan-stock"
                          aria-label={`Stockpile: ${stockpile.wood} wood, ${stockpile.stone} stone`}
                        >
                          <span className="clan-stock-item">Wood {stockpile.wood}</span>
                          <span className="clan-stock-item">Stone {stockpile.stone}</span>
                        </span>
                      )}
                      {next && built > 0 && (
                        <span className="clan-next">Next: {next}</span>
                      )}
                      {known.length > 0 && (
                        <span className="clan-knowledge">
                          {known.map((id) => (
                            <span key={id} className="clan-meme">{knowledgeById(id)?.name ?? id}</span>
                          ))}
                        </span>
                      )}
                      {!complete && (
                        <span
                          className="clan-culture-bar"
                          aria-label={`Culture ${Math.floor(clan.culture ?? 0)} of ${nextAt}`}
                        >
                          <span style={{ width: `${culturePct}%` }} />
                        </span>
                      )}
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="clan-panel-hint">
        Ideas spread by teaching nearby clan mates and are lost when the last holder dies.
      </p>
    </div>
  )
}
