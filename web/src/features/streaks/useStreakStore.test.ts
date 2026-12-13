import { beforeEach, describe, expect, it } from 'vitest'
import { advanceStreak, STREAK_STORAGE_KEY, useStreakStore } from './useStreakStore'
import type { StreakRecord } from './useStreakStore'

const empty: StreakRecord = { playedDates: [], streak: 0, best: 0, lastDate: null }

describe('advanceStreak', () => {
  it('starts at one on the first day', () => {
    expect(advanceStreak(empty, '2026-12-13')).toMatchObject({ streak: 1, best: 1, lastDate: '2026-12-13' })
  })

  it('extends on a consecutive day across a month boundary', () => {
    const first = advanceStreak(empty, '2026-11-30')
    expect(advanceStreak(first, '2026-12-01')).toMatchObject({ streak: 2, best: 2 })
  })

  it('restarts after a gap', () => {
    const first = advanceStreak(empty, '2026-12-10')
    expect(advanceStreak(first, '2026-12-13')).toMatchObject({ streak: 1 })
  })

  it('ignores the same day', () => {
    const first = advanceStreak(empty, '2026-12-13')
    expect(advanceStreak(first, '2026-12-13')).toBe(first)
  })

  it('keeps the best streak', () => {
    let record = empty
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) record = advanceStreak(record, day)
    record = advanceStreak(record, '2026-12-10')
    expect(record).toMatchObject({ streak: 1, best: 3 })
  })
})

describe('useStreakStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useStreakStore.setState({ playedDates: [], streak: 0, best: 0, lastDate: null })
  })

  it('records a day once and persists it', () => {
    useStreakStore.getState().recordToday(new Date(2026, 11, 13))
    useStreakStore.getState().recordToday(new Date(2026, 11, 13))

    expect(useStreakStore.getState().streak).toBe(1)
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toMatchObject({
      streak: 1,
      lastDate: '2026-12-13',
    })
  })
})
