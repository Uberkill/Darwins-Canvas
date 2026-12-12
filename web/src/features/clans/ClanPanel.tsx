import { useEffect, useState } from 'react'
import type { Clan } from '../../types'
import { worldRef } from '../../engine/worldRef'
import { memberCounts } from '../../engine/clans'
import './ClanPanel.css'

interface ClanRow {
  clan: Clan
  members: number
}

function readClans(): ClanRow[] {
  const counts = memberCounts(worldRef.current)
  const rows = (worldRef.current.clans ?? []).map((clan) => ({ clan, members: counts.get(clan.id) ?? 0 }))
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
 * Living clans first (largest first), then faded ones, so the player can see
 * which cultures share their world and which are history.
 */
export function ClanPanel() {
  const [rows, setRows] = useState<ClanRow[]>(readClans)

  useEffect(() => {
    // 1 Hz: clan membership changes on a generational timescale.
    const interval = setInterval(() => setRows(readClans()), 1000)
    return () => clearInterval(interval)
  }, [])

  const living = rows.filter((row) => row.clan.extinctAt === undefined).length

  return (
    <div className="clan-panel">
      <div className="clan-panel-summary" role="status" aria-label="Clan counts">
        {living} living clan{living === 1 ? '' : 's'}
        {rows.length > living ? ` - ${rows.length - living} faded` : ''}
      </div>

      {rows.length === 0 ? (
        <p className="clan-panel-empty">No clans yet - creatures found them as they spawn.</p>
      ) : (
        <ul className="clan-list">
          {rows.map(({ clan, members }) => (
            <li key={clan.id} className={`clan-row ${clan.extinctAt === undefined ? '' : 'extinct'}`}>
              <span className="clan-dot" style={{ background: clan.color }} aria-hidden="true" />
              <div className="clan-info">
                <span className="clan-name">{clan.name}</span>
                <span className="clan-meta">
                  {clan.extinctAt === undefined
                    ? `${members} member${members === 1 ? '' : 's'}`
                    : 'Faded into memory'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="clan-panel-hint">
        New creatures inherit their parent's clan, join a nearby one, or found a new culture.
      </p>
    </div>
  )
}
