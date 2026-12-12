import type { ClanRelation, WorldState } from '../../types'
import { knownBy } from '../../engine/culture'
import { BUILD_ORDER, settlementStage, STRUCTURE_DEFS } from '../../engine/settlements'
import { otherClanId, relationsOf } from '../../engine/relations'

/**
 * clanPage.ts - one consolidated page per living clan for the chronicle.
 *
 * Everything is derived from the world on read (members, settlement ladder,
 * memes, ties), so a clan page can never drift from the tabs that own each
 * system; it is a reading view, not a second registry.
 */
export interface ClanTie {
  name: string
  value: number
}

export interface ClanPage {
  id: string
  name: string
  color: string
  members: number
  stage: { level: number; label: string }
  structures: string[]
  known: string[]
  culture: number
  devotion: number
  allies: ClanTie[]
  rivals: ClanTie[]
}

export function buildClanPages(world: WorldState): ClanPage[] {
  const structures = world.structures ?? []
  const names = new Map((world.clans ?? []).map((clan) => [clan.id, clan.name]))
  const livingIds = new Set((world.clans ?? [])
    .filter((clan) => clan.extinctAt === undefined)
    .map((clan) => clan.id))

  return (world.clans ?? [])
    .filter((clan) => clan.extinctAt === undefined)
    .map((clan) => {
      const members = world.creatures.filter((creature) => creature.clanId === clan.id)
      const mine = structures.filter((structure) => structure.clanId === clan.id)
      const ties = relationsOf(world, clan.id)
        .map((relation: ClanRelation) => ({ id: otherClanId(relation, clan.id), value: Math.round(relation.value) }))
        .filter((tie) => livingIds.has(tie.id))
        .map((tie) => ({ name: names.get(tie.id) ?? 'Unknown', value: tie.value }))

      return {
        id: clan.id,
        name: clan.name,
        color: clan.color,
        members: members.length,
        stage: settlementStage(mine),
        structures: BUILD_ORDER
          .filter((type) => mine.some((structure) => structure.type === type && structure.progress >= 1))
          .map((type) => STRUCTURE_DEFS[type].name),
        known: knownBy(members, clan),
        culture: Math.floor(clan.culture ?? 0),
        devotion: Math.floor(clan.devotion ?? 0),
        allies: ties.filter((tie) => tie.value > 0).slice(0, 2),
        rivals: ties.filter((tie) => tie.value < 0).slice(0, 2),
      }
    })
    .sort((a, b) =>
      b.stage.level - a.stage.level || b.members - a.members || a.name.localeCompare(b.name))
}
