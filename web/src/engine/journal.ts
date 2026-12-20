import type { JournalEntry, WorldState } from '../types'

/**
 * journal.ts - bounded, save-friendly event log.
 *
 * Entries store a template key plus raw data instead of final prose, so copy
 * can change without invalidating old saves. The log is capped and evicted
 * oldest-first; it is a highlight reel, not an audit trail.
 */
export const JOURNAL_CAP = 200

export type JournalDraft = Omit<JournalEntry, 't'>

export function pushJournal(world: WorldState, draft: JournalDraft): void {
  if (!world.journal) world.journal = []
  world.journal.push({ t: world.totalTime ?? 0, ...draft })
  if (world.journal.length > JOURNAL_CAP) {
    world.journal.splice(0, world.journal.length - JOURNAL_CAP)
  }
}

type JournalData = Record<string, string | number>

const TEMPLATES: Record<string, (data: JournalData) => string> = {
  kill: (d) => `${d.predator} hunted ${d.prey}`,
  starved: (d) => `${d.name} starved`,
  oldAge: (d) => `${d.name} died of old age`,
  perished: (d) => `${d.name} perished`,
  drowned: (d) => `${d.name} drowned`,
  newGeneration: (d) => `Generation ${d.generation} was born - ${d.name}'s offspring`,
  levelUp: (d) => `${d.name} reached level ${d.level}`,
  extinction: (d) => `The ${d.diet} population went extinct`,
  clanFaded: (d) => `The ${d.name} clan faded into memory`,
  clanSchism: (d) => `The ${d.parent} clan split - the ${d.daughter} clan was founded`,
  clanStageUp: (d) => `The ${d.clan} clan grew into a ${d.stage}`,
  clanDiscovery: (d) => `The ${d.clan} clan discovered ${d.knowledge}`,
  clanKnowledgeLost: (d) => `The ${d.clan} clan lost the secret of ${d.knowledge}`,
  clanTradedKnowledge: (d) => `The ${d.clan} clan learned ${d.knowledge} from the ${d.teacher} clan`,
  structureBuilt: (d) => `The ${d.clan} clan built a ${d.structure}`,
  blessing: (d) => `The ${d.clan} clan received a blessing`,
  structureLost: (d) => `The ${d.clan} clan lost its ${d.structure} to raiders`,
  structureSieged: (d) => `The ${d.clan} clan's ${d.structure} fell to a war party`,
  warDeclared: (d) => `The ${d.a} and ${d.b} clans are at war`,
  warEnded: (d) => `The ${d.a} and ${d.b} clans made peace`,
  diplomacyGift: (d) => `You blessed the bond between the ${d.a} clan and the ${d.b} clan`,
  diplomacyIncite: (d) => `You turned the ${d.a} clan against the ${d.b} clan`,
  diplomacyPeace: (d) => `You brokered peace between the ${d.a} clan and the ${d.b} clan`,
  immigration: (d) => `${d.name} migrated in as a ${d.diet}`,
  weather: (d) => `Weather turned to ${d.weather}`,
  smite: (d) => `You smote ${d.name}`,
  heal: (d) => `You healed ${d.name}`,
  feed: () => 'You planted food',
  lure: () => 'You lured the creatures',
  thicket: () => 'You planted a thicket',
  bloom: () => 'You bloomed a patch of plants',
  bless: () => 'You blessed the living',
  dread: () => 'You struck dread into the living',
  divineRain: () => 'You brought the rain',
  divineMeteor: () => 'You called down a meteor',
  clone: (d) => `You cloned ${d.name}`,
  summon: (d) => `You released ${d.name}`,
  milestone: (d) => `Milestone unlocked: ${d.name}`,
  bossFell: (d) => `Boss ${d.name} has fallen`,
  matedBirth: (d) => `${d.name} was born to ${d.parents}`,
  eventMeteor: () => 'A meteor struck the terrarium',
  eventPlague: () => 'A plague swept through the terrarium',
  eventBloom: () => 'The plants bloomed',
  eventMigration: () => 'Migrants arrived in a wave',
  eventColdSnap: () => 'A cold snap settled in',
}

export function formatJournalEntry(entry: JournalEntry): string {
  const template = TEMPLATES[entry.textKey]
  if (!template) return entry.textKey
  return template(entry.data ?? {})
}
