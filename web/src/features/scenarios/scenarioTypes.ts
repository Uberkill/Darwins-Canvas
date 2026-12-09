import type { CreatureSize, DietType, JournalEntry, MovementType, WorldState } from '../../types'
import type { WorldDigest } from '../../utils/worldDigest'
import type { MapType } from '../../utils/terrainGenerator'

/**
 * scenarioTypes.ts - the shape of a directed-play expedition.
 *
 * Everything is data plus pure predicates so scenarios can be evaluated at
 * 1 Hz without touching the simulation, and tested in isolation.
 */
export type ScenarioIconName = 'Sun' | 'Crown' | 'Scale' | 'Calendar'

export interface StarterCreature {
  diet: DietType
  size?: CreatureSize
  movement?: MovementType
  name?: string
}

export interface ScenarioSetup {
  mapType: MapType
  mapSize: number
  starters: StarterCreature[]
  immigration: boolean
  /** Acts of God are off by default in expeditions. */
  events?: boolean
  fixedSeed?: number
  /** Track the first starter as "your creature" (used by Apex). */
  trackSubject?: boolean
}

export interface ScenarioContext {
  world: WorldState
  digest: WorldDigest
  journal: JournalEntry[]
  elapsed: number
}

export interface ScenarioCondition {
  id: string
  label: string
  check: (context: ScenarioContext) => boolean
}

export interface ScenarioRules {
  objective: string
  win: ScenarioCondition[]
  fail: ScenarioCondition[]
  score: (context: ScenarioContext) => number
}

export interface Scenario {
  id: string
  /** Key used for best scores; the daily uses its date so each day is separate. */
  scoreKey: string
  name: string
  tagline: string
  icon: ScenarioIconName
  setup: ScenarioSetup
  rules: ScenarioRules
  isDaily?: boolean
}

export type ScenarioStatus = 'running' | 'won' | 'lost'
