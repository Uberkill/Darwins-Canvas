import { create } from 'zustand'
import { getDateKey } from '../scenarios/scenarioDefinitions'

/**
 * useStreakStore - consecutive days of play, kept in localStorage.
 *
 * Entering any world marks the day. A day already marked changes nothing, a
 * consecutive day extends the streak and any gap restarts it at one. The
 * record keeps a short history so the calendar can draw it.
 */
export const STREAK_STORAGE_KEY = 'darwins-canvas-streak'
export const STREAK_HISTORY_DAYS = 60

export interface StreakRecord {
  playedDates: string[]
  streak: number
  best: number
  lastDate: string | null
}

const EMPTY: StreakRecord = { playedDates: [], streak: 0, best: 0, lastDate: null }

/** The local calendar day before `key` (YYYY-MM-DD). */
export function previousDateKey(key: string): string {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() - 1)
  return getDateKey(date)
}

/** Pure: what today does to the record. The same day changes nothing. */
export function advanceStreak(record: StreakRecord, today: string): StreakRecord {
  if (record.lastDate === today) return record
  const streak = record.lastDate === previousDateKey(today) ? record.streak + 1 : 1
  return {
    playedDates: [...record.playedDates.filter((date) => date !== today), today]
      .slice(-STREAK_HISTORY_DAYS),
    streak,
    best: Math.max(record.best, streak),
    lastDate: today,
  }
}

function load(): StreakRecord {
  if (typeof localStorage === 'undefined') return EMPTY
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<StreakRecord>
    return {
      playedDates: Array.isArray(parsed.playedDates)
        ? parsed.playedDates.filter((date): date is string => typeof date === 'string')
        : [],
      streak: Number.isFinite(parsed.streak) ? Math.max(0, parsed.streak!) : 0,
      best: Number.isFinite(parsed.best) ? Math.max(0, parsed.best!) : 0,
      lastDate: typeof parsed.lastDate === 'string' ? parsed.lastDate : null,
    }
  } catch {
    // Corrupt or denied storage must never block the game from starting.
    return EMPTY
  }
}

function persist(record: StreakRecord): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Storage can be full or denied; the in-memory streak still works.
  }
}

interface StreakState extends StreakRecord {
  recordToday: (date?: Date) => void
}

export const useStreakStore = create<StreakState>((set, get) => ({
  ...load(),

  recordToday: (date = new Date()) => {
    const current: StreakRecord = {
      playedDates: get().playedDates,
      streak: get().streak,
      best: get().best,
      lastDate: get().lastDate,
    }
    const next = advanceStreak(current, getDateKey(date))
    if (next === current) return
    set(next)
    persist(next)
  },
}))
