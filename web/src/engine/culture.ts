import type { Clan, Creature, WorldState } from '../types'
import { pushJournal } from './journal'
import { getClan } from './clans'

/**
 * culture.ts - knowledge as memes, not genes.
 *
 * A creature carries knowledge ids; a clan "knows" a meme while at least one
 * living member carries it. Memes spread by teaching nearby clan mates and by
 * inheritance, and are lost when the last holder dies - the dark-age rule.
 * Nothing here draws from the simulation PRNG, so culture cannot perturb a
 * seeded run.
 */
export interface KnowledgeDefinition {
  id: string
  name: string
  description: string
}

/** Discovery order: each entry is learned in turn as culture accumulates. */
export const KNOWLEDGE: KnowledgeDefinition[] = [
  { id: 'FORAGING', name: 'Foraging', description: 'Which plants are food.' },
  { id: 'KINSHIP', name: 'Kinship', description: 'Who is family.' },
  { id: 'HUNTING', name: 'Hunting', description: 'How to bring down prey.' },
  { id: 'MOURNING', name: 'Mourning', description: 'What to do with the dead.' },
  { id: 'FIRE', name: 'Fire', description: 'Warmth and light after dark.' },
]

/** Culture points needed per knowledge, multiplied by what is already known. */
export const CULTURE_PER_KNOWLEDGE = 10
export const TEACH_INTERVAL = 3
export const TEACH_RADIUS = 250

export const CULTURE_MEAL = 0.1
export const CULTURE_KILL = 2
export const CULTURE_BIRTH = 3
export const CULTURE_DEATH = 1

export function knowledgeById(id: string): KnowledgeDefinition | undefined {
  return KNOWLEDGE.find((entry) => entry.id === id)
}

/**
 * What holding a meme changes in the world. Effects follow the individual
 * holder - culture spreads person to person, so a clan's bonus grows as its
 * members learn - and each constant is consumed at one place (combat, feeding,
 * sight, carrion).
 */
export const HUNTING_DAMAGE_BONUS = 1.15
export const FORAGING_YIELD_BONUS = 1.15
/** Fire keeps night sight from dropping below this multiplier. */
export const FIRE_SIGHT_FLOOR = 0.9

/** Whether a creature personally carries a meme. */
export function knows(creature: Creature, knowledgeId: string): boolean {
  return creature.knowledge?.includes(knowledgeId) ?? false
}

/**
 * Credits a clan for what a member did, and discovers the next meme when the
 * culture threshold is crossed. The actor becomes the first holder.
 */
export function addCulture(world: WorldState, creature: Creature, amount: number): void {
  const clan = getClan(world, creature.clanId)
  if (!clan) return

  const discovered = clan.discovered ?? []
  clan.culture = (clan.culture ?? 0) + amount
  if (clan.culture < (discovered.length + 1) * CULTURE_PER_KNOWLEDGE) return

  const next = KNOWLEDGE.find((entry) => !discovered.includes(entry.id))
  if (!next) return

  clan.discovered = [...discovered, next.id]
  creature.knowledge = [...(creature.knowledge ?? []), next.id]
  pushJournal(world, {
    type: 'MILESTONE',
    textKey: 'clanDiscovery',
    data: { clan: clan.name, knowledge: next.name },
  })
}

function withinTeachRadius(a: Creature, b: Creature): boolean {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy <= TEACH_RADIUS * TEACH_RADIUS
}

/**
 * One teaching pass (throttled by the caller): each known meme spreads to one
 * nearby clan mate, and a meme with no living holder is lost for good.
 */
export function teachKnowledge(world: WorldState): void {
  if (!world.clans || world.clans.length === 0) return

  const byClan = new Map<string, Creature[]>()
  for (const creature of world.creatures) {
    if (!creature.clanId) continue
    const members = byClan.get(creature.clanId)
    if (members) members.push(creature)
    else byClan.set(creature.clanId, [creature])
  }

  for (const [clanId, members] of byClan) {
    const clan = getClan(world, clanId)
    if (!clan || !clan.discovered || clan.discovered.length === 0) continue

    for (const knowledgeId of [...clan.discovered]) {
      const holders = members.filter((member) => member.knowledge?.includes(knowledgeId))
      if (holders.length === 0) {
        clan.discovered = clan.discovered.filter((id) => id !== knowledgeId)
        pushJournal(world, {
          type: 'EXTINCTION',
          textKey: 'clanKnowledgeLost',
          data: { clan: clan.name, knowledge: knowledgeById(knowledgeId)?.name ?? knowledgeId },
        })
        continue
      }

      const student = members.find((member) =>
        !member.knowledge?.includes(knowledgeId) &&
        holders.some((holder) => withinTeachRadius(holder, member)))
      if (student) {
        student.knowledge = [...(student.knowledge ?? []), knowledgeId]
      }
    }
  }
}

/**
 * Trade of ideas between clans: the first meme the teacher clan still holds a
 * living holder for, and the student lacks, passes to the student's nearest
 * member (array order) and into its registry. Returns the meme id, if any.
 */
export function shareKnowledge(world: WorldState, fromClanId: string, toClanId: string): string | undefined {
  if (fromClanId === toClanId) return undefined
  const from = getClan(world, fromClanId)
  const to = getClan(world, toClanId)
  if (!from || !to) return undefined
  const student = world.creatures.find((creature) => creature.clanId === toClanId && creature.health > 0)
  if (!student) return undefined

  for (const knowledgeId of from.discovered ?? []) {
    if ((to.discovered ?? []).includes(knowledgeId)) continue
    const holder = world.creatures.some((creature) =>
      creature.clanId === fromClanId && creature.knowledge?.includes(knowledgeId))
    if (!holder) continue

    to.discovered = [...(to.discovered ?? []), knowledgeId]
    student.knowledge = [...(student.knowledge ?? []), knowledgeId]
    pushJournal(world, {
      type: 'MILESTONE',
      textKey: 'clanTradedKnowledge',
      data: {
        clan: to.name,
        knowledge: knowledgeById(knowledgeId)?.name ?? knowledgeId,
        teacher: from.name,
      },
    })
    return knowledgeId
  }
  return undefined
}

/** Union of two parents' memes, cloned so a baby never shares an array. */
export function inheritedKnowledge(parent: Creature, secondParent?: Creature): string[] {
  return [...new Set([...(parent.knowledge ?? []), ...(secondParent?.knowledge ?? [])])]
}

/** Clans cannot know a meme no living member carries. Used by the UI. */
export function knownBy(members: Creature[], clan: Clan): string[] {
  return (clan.discovered ?? []).filter((id) => members.some((member) => member.knowledge?.includes(id)))
}
