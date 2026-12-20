import { useEffect, useState } from 'react'
import type { Clan, ClanTradition, Creature } from '../../types'
import { worldRef } from '../../engine/worldRef'
import { CULTURE_PER_KNOWLEDGE, KNOWLEDGE, knownBy, knowledgeById } from '../../engine/culture'
import { otherClanId, relationsOf, stance } from '../../engine/relations'
import type { Stance } from '../../engine/relations'
import { settlementStage } from '../../engine/settlements'
import { DiplomacyPanel } from './DiplomacyPanel'
import './ClanPanel.css'

const TRADITION_LABELS: Record<ClanTradition, string> = {
  PEACEFUL: 'Peaceful',
  WARLIKE: 'War-like',
  TRADER: 'Traders',
  DEVOUT: 'Devout',
}

interface ClanTie {
  id: string
  name: string
  value: number
  stance: Stance
}

interface ClanRow {
  clan: Clan
  members: number
  known: string[]
  ties: ClanTie[]
  stage: string
}

function readClans(): ClanRow[] {
  const byClan = new Map<string, Creature[]>()
  for (const creature of worldRef.current.creatures) {
    if (!creature.clanId) continue
    const members = byClan.get(creature.clanId)
    if (members) members.push(creature)
    else byClan.set(creature.clanId, [creature])
  }

  const clans = worldRef.current.clans ?? []
  const names = new Map(clans.map((clan) => [clan.id, clan.name]))
  const structures = worldRef.current.structures ?? []
  const rows = clans.map((clan) => {
    const members = byClan.get(clan.id) ?? []
    const ties = relationsOf(worldRef.current, clan.id)
      .filter((relation) => stance(relation.value) !== 'NEUTRAL')
      .slice(0, 3)
      .map((relation) => {
        const otherId = otherClanId(relation, clan.id)
        return {
          id: otherId,
          name: names.get(otherId) ?? 'Unknown',
          value: Math.round(relation.value),
          stance: stance(relation.value),
        }
      })
    return {
      clan,
      members: members.length,
      known: knownBy(members, clan),
      ties,
      stage: settlementStage(structures.filter((structure) => structure.clanId === clan.id)).label,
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
          {rows.map(({ clan, members, known, ties, stage }) => {
            const nextAt = ((clan.discovered?.length ?? 0) + 1) * CULTURE_PER_KNOWLEDGE
            const culturePct = Math.min(100, ((clan.culture ?? 0) / nextAt) * 100)
            const complete = (clan.discovered?.length ?? 0) >= KNOWLEDGE.length
            return (
              <li key={clan.id} className={`clan-row ${clan.extinctAt === undefined ? '' : 'extinct'}`}>
                <span className="clan-dot" style={{ background: clan.color }} aria-hidden="true" />
                <div className="clan-info">
                  <span className="clan-name-row">
                    <span className="clan-name">{clan.name}</span>
                    {clan.extinctAt === undefined && clan.tradition && (
                      <span className="clan-tradition">{TRADITION_LABELS[clan.tradition]}</span>
                    )}
                    {clan.extinctAt === undefined && (
                      <span className="clan-tradition clan-stage">{stage}</span>
                    )}
                  </span>
                  <span className="clan-meta">
                    {clan.extinctAt === undefined
                      ? `${members} member${members === 1 ? '' : 's'}`
                      : 'Faded into memory'}
                  </span>
                  {clan.extinctAt === undefined && (
                    <>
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
                          role="progressbar"
                          aria-label={`Culture ${Math.floor(clan.culture ?? 0)} of ${nextAt}`}
                          aria-valuemin={0}
                          aria-valuemax={nextAt}
                          aria-valuenow={Math.floor(clan.culture ?? 0)}
                        >
                          <span style={{ width: `${culturePct}%` }} />
                        </span>
                      )}
                      {ties.length > 0 && (
                        <span className="clan-ties">
                          {ties.map((tie) => (
                            <span key={tie.id} className={`clan-tie ${tie.stance.toLowerCase()}`}>
                              {tie.stance === 'WAR' ? 'War' : tie.stance === 'WARY' ? 'Wary' : tie.stance === 'ALLY' ? 'Ally' : 'Friend'}
                              : {tie.name} {tie.value > 0 ? '+' : ''}{tie.value}
                            </span>
                          ))}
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

      <DiplomacyPanel />
    </div>
  )
}
