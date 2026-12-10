import { gradeRank, type BiodiversityGrade } from '../../utils/worldDigest'
import { hashSeed } from '../../engine/random'
import type { Scenario, ScenarioCondition, ScenarioContext } from './scenarioTypes'

/**
 * scenarioDefinitions.ts - the first expedition set.
 *
 * All conditions are stateless reads over the digest, journal and clock, so a
 * run can be evaluated at 1 Hz without bookkeeping.
 */

const allDietsAlive: ScenarioCondition = {
  id: 'all-diets-alive',
  label: 'Every diet alive',
  check: ({ digest }) => digest.herbivores > 0 && digest.carnivores > 0 && digest.omnivores > 0,
}

const anyDietExtinct: ScenarioCondition = {
  id: 'any-diet-extinct',
  label: 'No diet may go extinct',
  check: ({ digest }) => digest.herbivores === 0 || digest.carnivores === 0 || digest.omnivores === 0,
}

const survivedFor = (seconds: number): ScenarioCondition => ({
  id: `survived-${seconds}`,
  label: `Survive ${Math.round(seconds / 60)} min`,
  check: ({ elapsed }) => elapsed >= seconds,
})

const gradeAtLeast = (grade: BiodiversityGrade): ScenarioCondition => ({
  id: `grade-${grade}`,
  label: `Biodiversity grade ${grade}+`,
  check: ({ digest }) => gradeRank(digest.grade) >= gradeRank(grade),
})

function getSubject(world: ScenarioContext['world']) {
  const id = world.scratchpad.scenarioSubjectId
  if (!id) return null
  return world.creatures.find((creature) => creature.id === id) ?? null
}

export function baseScenarioScore({ elapsed, digest }: ScenarioContext): number {
  return Math.round(elapsed + digest.biodiversity * 100 + digest.maxGeneration * 50)
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'drought-watch',
    scoreKey: 'drought-watch',
    name: 'Drought Watch',
    tagline: 'Keep the whole food chain alive through a drought.',
    icon: 'Sun',
    setup: {
      mapType: 'great-lakes',
      mapSize: 1,
      immigration: false,
      events: false,
      starters: [
        { diet: 'HERBIVORE', name: 'Grazer' },
        { diet: 'HERBIVORE', name: 'Grazer' },
        { diet: 'CARNIVORE', name: 'Hunter' },
        { diet: 'CARNIVORE', name: 'Hunter' },
        { diet: 'OMNIVORE', name: 'Scavenger' },
        { diet: 'OMNIVORE', name: 'Scavenger' },
      ],
    },
    rules: {
      objective: 'Survive 4 minutes with every diet still alive.',
      win: [survivedFor(240), allDietsAlive],
      fail: [anyDietExtinct],
      score: baseScenarioScore,
    },
  },
  {
    id: 'apex',
    scoreKey: 'apex',
    name: 'Apex',
    tagline: 'Raise a single hunter to boss tier.',
    icon: 'Crown',
    setup: {
      mapType: 'pangaea',
      mapSize: 1,
      immigration: false,
      events: false,
      trackSubject: true,
      starters: [
        { diet: 'CARNIVORE', size: 'LARGE', movement: 'PACER', name: 'Progenitor' },
        ...Array.from({ length: 8 }, () => ({ diet: 'HERBIVORE' as const, name: 'Prey' })),
      ],
    },
    rules: {
      objective: 'Raise your creature to level 5 before it dies.',
      win: [{
        id: 'subject-level-5',
        label: 'Your creature reaches level 5',
        check: ({ world }) => (getSubject(world)?.level ?? 0) >= 5,
      }],
      fail: [{
        id: 'subject-dead',
        label: 'Your creature must survive',
        check: ({ world }) => getSubject(world) === null,
      }],
      score: baseScenarioScore,
    },
  },
  {
    id: 'balance',
    scoreKey: 'balance',
    name: 'Balance',
    tagline: 'Build a stable, diverse food web.',
    icon: 'Scale',
    setup: {
      mapType: 'archipelago',
      mapSize: 1,
      immigration: false,
      events: false,
      starters: [
        { diet: 'HERBIVORE', name: 'Grazer' },
        { diet: 'HERBIVORE', name: 'Grazer' },
        { diet: 'HERBIVORE', name: 'Grazer' },
        { diet: 'CARNIVORE', name: 'Hunter' },
        { diet: 'CARNIVORE', name: 'Hunter' },
        { diet: 'OMNIVORE', name: 'Scavenger' },
        { diet: 'OMNIVORE', name: 'Scavenger' },
      ],
    },
    rules: {
      objective: 'Hold grade B+ for 5 minutes with every diet alive.',
      win: [survivedFor(300), allDietsAlive, gradeAtLeast('B')],
      fail: [anyDietExtinct],
      score: baseScenarioScore,
    },
  },
]

/** Local calendar day, e.g. 2026-12-09. */
export function getDateKey(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Daily rewards are monotonic against clock changes.
 *
 * The daily key is calendar-based, so moving the clock forward used to mint a
 * "new" daily reward every time. A stored high-water mark pays at most once per
 * date, and nothing when the clock is set backwards.
 */
export function shouldPayDailyReward(today: string, lastAwarded: string | null): boolean {
  return !lastAwarded || today > lastAwarded
}

/**
 * One seeded expedition per day, rotating through the scenario set.
 * Same date -> same base scenario, terrain seed and creature spawns.
 */
export function getDailyScenario(date = new Date()): Scenario {
  const dateKey = getDateKey(date)
  const base = SCENARIOS[hashSeed(dateKey) % SCENARIOS.length]
  return {
    ...base,
    id: 'daily',
    scoreKey: `daily:${dateKey}`,
    name: 'Daily Terrarium',
    tagline: `${base.name} - everyone gets the same world today.`,
    isDaily: true,
    setup: { ...base.setup, fixedSeed: hashSeed(`daily:${dateKey}`) },
  }
}
