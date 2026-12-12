import type { JournalEntry } from '../../types'
import { formatJournalEntry } from '../../engine/journal'

/**
 * chronicle.ts - groups the journal into readable chapters.
 *
 * The journal is a flat, capped highlight reel; the chronicle cuts it into
 * eras (a long silence or a full chapter starts a new one) and titles each
 * chapter after its most significant event. Pure: nothing is stored.
 */
export const CHAPTER_SECONDS = 180
export const CHAPTER_MAX_ENTRIES = 12

export interface ChronicleChapter {
  id: string
  title: string
  from: number
  to: number
  entries: JournalEntry[]
}

/** Most significant first; the first key present in a chapter titles it. */
const TITLE_PRIORITY = [
  'warDeclared',
  'warEnded',
  'structureSieged',
  'structureLost',
  'clanFaded',
  'clanDiscovery',
  'clanKnowledgeLost',
  'clanTradedKnowledge',
  'eventMeteor',
  'eventPlague',
  'extinction',
]

export function chapterTitle(entries: JournalEntry[]): string {
  for (const key of TITLE_PRIORITY) {
    const entry = entries.find((candidate) => candidate.textKey === key)
    if (entry) return formatJournalEntry(entry)
  }
  const first = entries[0]
  return first ? formatJournalEntry(first) : 'An empty age'
}

export function buildChronicle(journal: JournalEntry[] | undefined): ChronicleChapter[] {
  const chapters: ChronicleChapter[] = []

  for (const entry of journal ?? []) {
    const current = chapters[chapters.length - 1]
    const startsNewChapter = !current ||
      entry.t - current.from > CHAPTER_SECONDS ||
      current.entries.length >= CHAPTER_MAX_ENTRIES

    if (startsNewChapter) {
      chapters.push({ id: `${entry.t}-${chapters.length}`, title: '', from: entry.t, to: entry.t, entries: [entry] })
    } else {
      current.entries.push(entry)
      current.to = entry.t
    }
  }

  for (const chapter of chapters) chapter.title = chapterTitle(chapter.entries)
  return chapters
}

/** mm:ss, for chapter ranges and the panel. */
export function formatChronicleTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes}:${rest.toString().padStart(2, '0')}`
}
