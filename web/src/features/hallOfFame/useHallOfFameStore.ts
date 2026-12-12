import { create } from 'zustand'
import type { Creature, CreatureSize, DietType, MovementType, WorldState } from '../../types'
import { generateEpitaph } from '../../utils/loreGenerator'

/**
 * useHallOfFameStore - the cross-world record of legendary creatures.
 *
 * A creature earns a place by living loudly: enough kills, a long life or a
 * boss level. Entries are capped and kept strongest-first in localStorage, so
 * the Hall survives every save slot and world reset.
 */
export const LEGEND_KILLS = 5
export const LEGEND_AGE = 200
export const LEGEND_LEVEL = 5
export const MAX_LEGENDS = 60
export const HALL_STORAGE_KEY = 'darwins-canvas-hall-of-fame'

export interface LegendEntry {
  id: string
  name: string
  diet: DietType
  movement: MovementType
  size: CreatureSize
  hueShift: number
  kills: number
  foodEaten: number
  level: number
  age: number
  generation: number
  clanName?: string
  epitaph: string
  recordedAt: number
}

export function isLegend(creature: Creature): boolean {
  return creature.kills >= LEGEND_KILLS ||
    creature.age >= LEGEND_AGE ||
    creature.level >= LEGEND_LEVEL
}

export function legendScore(entry: LegendEntry): number {
  return entry.kills * 10 + entry.level * 5 + entry.age / 20
}

function isLegendEntry(value: unknown): value is LegendEntry {
  const entry = value as LegendEntry
  return !!entry && typeof entry === 'object' &&
    typeof entry.id === 'string' &&
    typeof entry.name === 'string' &&
    Number.isFinite(entry.kills) &&
    Number.isFinite(entry.age) &&
    Number.isFinite(entry.level)
}

function toLegend(world: WorldState, creature: Creature): LegendEntry {
  const clan = world.clans?.find((entry) => entry.id === creature.clanId)
  return {
    id: creature.id,
    name: creature.name,
    diet: creature.diet,
    movement: creature.movement,
    size: creature.size,
    hueShift: creature.hueShift,
    kills: creature.kills,
    foodEaten: creature.foodEaten,
    level: creature.level,
    age: Math.round(creature.age),
    generation: creature.generation,
    clanName: clan?.name,
    epitaph: generateEpitaph(creature),
    recordedAt: Date.now(),
  }
}

function load(): LegendEntry[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(HALL_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter(isLegendEntry) : []
  } catch {
    // Corrupt or denied storage must never block the game from starting.
    return []
  }
}

function persist(entries: LegendEntry[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(HALL_STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // Storage can be full or denied; the in-memory Hall still works.
  }
}

interface HallOfFameState {
  entries: LegendEntry[]
  record: (world: WorldState, creature: Creature) => boolean
}

export const useHallOfFameStore = create<HallOfFameState>((set, get) => ({
  entries: load(),

  record: (world, creature) => {
    if (!isLegend(creature)) return false
    if (get().entries.some((entry) => entry.id === creature.id)) return false
    const entries = [...get().entries, toLegend(world, creature)]
      .sort((a, b) => legendScore(b) - legendScore(a))
      .slice(0, MAX_LEGENDS)
    set({ entries })
    persist(entries)
    return true
  },
}))
