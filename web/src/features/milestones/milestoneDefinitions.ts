import type { JournalEntry, WorldState } from '../../types'
import type { WorldDigest } from '../../utils/worldDigest'

/**
 * milestoneDefinitions.ts - declarative achievements.
 *
 * `check` runs at 1 Hz against a context built from the world, so every
 * definition must be a cheap pure read. No side effects here.
 */
export type MilestoneIconName = 'Swords' | 'Crown' | 'Users' | 'Dna' | 'Scale' | 'Sun' | 'Skull'

export interface MilestoneContext {
  digest: WorldDigest
  journal: JournalEntry[]
  world: WorldState
}

export interface Milestone {
  id: string
  name: string
  description: string
  icon: MilestoneIconName
  check: (context: MilestoneContext) => boolean
}

const hasEvent = (journal: JournalEntry[], type: JournalEntry['type']): boolean =>
  journal.some((entry) => entry.type === type)

export const MILESTONES: Milestone[] = [
  {
    id: 'first-blood',
    name: 'First Blood',
    description: 'Witness your first kill.',
    icon: 'Swords',
    check: ({ journal }) => hasEvent(journal, 'KILL'),
  },
  {
    id: 'apex',
    name: 'Apex',
    description: 'Raise a creature to level 10.',
    icon: 'Crown',
    check: ({ journal }) =>
      journal.some((entry) => entry.type === 'LEVEL_UP' && entry.data?.level === 10),
  },
  {
    id: 'thriving',
    name: 'Thriving',
    description: 'Have 100 creatures alive at once.',
    icon: 'Users',
    check: ({ digest }) => digest.total >= 100,
  },
  {
    id: 'dynasty',
    name: 'Dynasty',
    description: 'Reach generation 10.',
    icon: 'Dna',
    check: ({ digest }) => digest.maxGeneration >= 10,
  },
  {
    id: 'balanced',
    name: 'Balanced World',
    description: 'Reach biodiversity grade B.',
    icon: 'Scale',
    check: ({ digest }) => digest.grade === 'S' || digest.grade === 'A' || digest.grade === 'B',
  },
  {
    id: 'drought-survivor',
    name: 'Drought Survivor',
    description: 'Outlast a drought with every diet still alive.',
    icon: 'Sun',
    check: ({ journal, digest, world }) => {
      const droughtStart = [...journal]
        .reverse()
        .find((entry) => entry.type === 'WEATHER' && entry.data?.weather === 'drought')
      if (!droughtStart) return false
      // A drought lasts half a weather cycle (60 s); require the full span.
      if ((world.totalTime ?? 0) - droughtStart.t < 60) return false
      return digest.herbivores > 0 && digest.carnivores > 0 && digest.omnivores > 0
    },
  },
  {
    id: 'circle-of-life',
    name: 'Circle of Life',
    description: 'Witness a population go extinct.',
    icon: 'Skull',
    check: ({ journal }) => hasEvent(journal, 'EXTINCTION'),
  },
]
