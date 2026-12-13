import { create } from 'zustand'
import { campaignChapter } from './campaignDefinitions'

/**
 * useCampaignStore - which story chapters the player has finished.
 *
 * Persisted in localStorage as a plain id list; unknown ids are ignored so a
 * renamed chapter cannot leak into the story.
 */
export const CAMPAIGN_STORAGE_KEY = 'darwins-canvas-campaign'

function load(): string[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(CAMPAIGN_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    // Corrupt or denied storage must never block the game from starting.
    return []
  }
}

function persist(completed: string[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(completed))
  } catch {
    // Storage can be full or denied; the in-memory story still works.
  }
}

interface CampaignState {
  completed: string[]
  complete: (chapterId: string) => void
}

export const useCampaignStore = create<CampaignState>((set, get) => ({
  completed: load(),

  complete: (chapterId) => {
    if (!campaignChapter(chapterId)) return
    if (get().completed.includes(chapterId)) return
    const completed = [...get().completed, chapterId]
    set({ completed })
    persist(completed)
  },
}))
