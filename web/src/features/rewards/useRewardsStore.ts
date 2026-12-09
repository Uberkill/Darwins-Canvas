import { create } from 'zustand'
import { getRewards, saveRewards } from '../collection/collectionDB'
import { audio } from '../../engine/audioEngine'

/**
 * Research Points: earned once per milestone and once per expedition win,
 * spent on cosmetic unlocks. The `awarded` list makes awards idempotent so
 * reloading a save never pays twice.
 */
interface RewardsState {
  points: number
  spent: number
  unlocks: string[]
  awarded: string[]
  loaded: boolean
  load: () => Promise<void>
  awardOnce: (key: string, amount: number) => Promise<void>
  purchase: (id: string, cost: number) => Promise<boolean>
}

function persist(state: Pick<RewardsState, 'points' | 'spent' | 'unlocks' | 'awarded'>): void {
  saveRewards({
    points: state.points,
    spent: state.spent,
    unlocks: state.unlocks,
    awarded: state.awarded,
  }).catch((err) => console.error('Failed to save rewards', err))
}

// One shared in-flight load: two awards unlocking in the same tick must not
// each overwrite the store with the same stale DB snapshot.
let loadPromise: Promise<void> | null = null

export const useRewardsStore = create<RewardsState>((set, get) => ({
  points: 0,
  spent: 0,
  unlocks: [],
  awarded: [],
  loaded: false,

  load: async () => {
    if (get().loaded) return
    if (loadPromise) return loadPromise
    loadPromise = (async () => {
      try {
        const data = await getRewards()
        set({ ...data, loaded: true })
      } catch (err) {
        // Keep `loaded` false: persisting the zeroed store over the real record
        // would wipe every point, unlock and one-time award key.
        console.error('Failed to load rewards', err)
      } finally {
        loadPromise = null
      }
    })()
    return loadPromise
  },

  awardOnce: async (key, amount) => {
    if (!get().loaded) await get().load()
    if (!get().loaded) return
    const state = get()
    if (state.awarded.includes(key)) return
    set({ points: state.points + amount, awarded: [...state.awarded, key] })
    persist(get())
  },

  purchase: async (id, cost) => {
    if (!get().loaded) await get().load()
    if (!get().loaded) return false
    const state = get()
    if (state.unlocks.includes(id)) return false
    if (state.points - state.spent < cost) return false
    set({ unlocks: [...state.unlocks, id], spent: state.spent + cost })
    persist(get())
    audio.playUIPop()
    return true
  },
}))
