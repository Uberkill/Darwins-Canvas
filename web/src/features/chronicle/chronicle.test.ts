import { describe, expect, it } from 'vitest'
import {
  buildChronicle, chapterTitle, CHAPTER_MAX_ENTRIES, CHAPTER_SECONDS, formatChronicleTime,
} from './chronicle'
import type { JournalEntry } from '../../types'

const entry = (t: number, textKey = 'kill', data: Record<string, string> = { predator: 'A', prey: 'B' }): JournalEntry =>
  ({ t, type: 'KILL', textKey, data })

describe('chronicle', () => {
  it('groups entries into one chapter inside the time window', () => {
    const chapters = buildChronicle([entry(0), entry(10), entry(CHAPTER_SECONDS)])

    expect(chapters).toHaveLength(1)
    expect(chapters[0]).toMatchObject({ from: 0, to: CHAPTER_SECONDS })
  })

  it('starts a new chapter after a long silence', () => {
    const chapters = buildChronicle([entry(0), entry(CHAPTER_SECONDS + 1)])

    expect(chapters).toHaveLength(2)
    expect(chapters[1].from).toBe(CHAPTER_SECONDS + 1)
  })

  it('caps a chapter length', () => {
    const entries = Array.from({ length: CHAPTER_MAX_ENTRIES + 1 }, (_, i) => entry(i))

    expect(buildChronicle(entries)).toHaveLength(2)
  })

  it('titles a chapter after its most significant event', () => {
    const entries = [
      entry(1, 'weather', { weather: 'rain' }),
      entry(2, 'warDeclared', { a: 'Ember Kin', b: 'Moss Folk' }),
      entry(3, 'kill', { predator: 'A', prey: 'B' }),
    ]

    expect(chapterTitle(entries)).toBe('The Ember Kin and Moss Folk clans are at war')
  })

  it('falls back to the first entry when nothing is notable', () => {
    expect(chapterTitle([entry(1, 'bloom')])).toBe('You bloomed a patch of plants')
    expect(chapterTitle([])).toBe('An empty age')
  })

  it('formats times as mm:ss', () => {
    expect(formatChronicleTime(0)).toBe('0:00')
    expect(formatChronicleTime(65)).toBe('1:05')
    expect(formatChronicleTime(-4)).toBe('0:00')
  })

  it('returns no chapters for an empty journal', () => {
    expect(buildChronicle(undefined)).toEqual([])
  })
})
