import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { SKILL_NAMES, WORK_SKILLS, skillLevel } from '../../engine/skills'
import type { SkillId } from '../../types'
import './SkillsPanel.css'

/**
 * SkillsPanel - who in each clan has learned what, by doing it.
 *
 * Skills are earned in the world (building, mining, war, tending) and their
 * levels are derived from XP, so this panel only groups the living creatures
 * and reads them back. It answers "what is this clan good at", which the
 * settlement view alone cannot.
 */
interface SkillCell {
  skill: SkillId
  best: number
  holders: number
}

interface ClanSkills {
  id: string
  name: string
  color: string
  extinct: boolean
  members: number
  cells: SkillCell[]
}

function readClans(): ClanSkills[] {
  const world = worldRef.current
  const members = new Map<string, typeof world.creatures>()
  for (const creature of world.creatures) {
    if (!creature.clanId) continue
    const list = members.get(creature.clanId)
    if (list) list.push(creature)
    else members.set(creature.clanId, [creature])
  }

  return (world.clans ?? [])
    .map((clan) => {
      const group = members.get(clan.id) ?? []
      const cells = WORK_SKILLS.map((skill) => {
        let best = 0
        let holders = 0
        for (const creature of group) {
          const level = skillLevel(creature, skill)
          if (level <= 0) continue
          holders++
          if (level > best) best = level
        }
        return { skill, best, holders }
      })
        .filter((cell) => cell.best > 0)
        .sort((a, b) => b.best - a.best || a.skill.localeCompare(b.skill))
      return { id: clan.id, name: clan.name, color: clan.color, extinct: clan.extinctAt !== undefined, members: group.length, cells }
    })
    .sort((a, b) => Number(a.extinct) - Number(b.extinct) || b.members - a.members || a.name.localeCompare(b.name))
}

export function SkillsPanel() {
  const [clans, setClans] = useState<ClanSkills[]>(readClans)
  useEffect(() => {
    // 1 Hz: skills change on a generational timescale.
    const interval = setInterval(() => setClans(readClans()), 1000)
    return () => clearInterval(interval)
  }, [])

  const skilled = clans.reduce((sum, clan) => sum + clan.cells.reduce((n, cell) => n + cell.holders, 0), 0)

  return (
    <div className="skills-panel">
      <div className="skills-panel-summary" role="status" aria-label="Skills summary">
        {skilled === 0
          ? 'No creature has earned a skill yet - they learn by working, fighting and tending.'
          : `${skilled} skilled creature${skilled === 1 ? '' : 's'} across ${clans.filter((clan) => clan.cells.length > 0).length} clan${clans.filter((clan) => clan.cells.length > 0).length === 1 ? '' : 's'}`}
      </div>

      <ul className="skills-list">
        {clans.map((clan) => (
          <li key={clan.id} className={`skills-row ${clan.extinct ? 'extinct' : ''}`}>
            <span className="skills-dot" style={{ background: clan.color }} aria-hidden="true" />
            <div className="skills-info">
              <span className="skills-name">
                {clan.name}
                <span className="skills-members">
                  {clan.extinct ? 'faded' : `${clan.members} member${clan.members === 1 ? '' : 's'}`}
                </span>
              </span>
              {clan.cells.length > 0 && (
                <span className="skills-chips">
                  {clan.cells.map((cell) => (
                    <span key={cell.skill} className={`skills-chip ${cell.skill.toLowerCase()}`}>
                      {SKILL_NAMES[cell.skill]} Lv {cell.best}
                      {cell.holders > 1 ? ` x${cell.holders}` : ''}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
