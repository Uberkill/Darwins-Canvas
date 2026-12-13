import { create } from 'zustand'
import type { Milestone } from './milestoneDefinitions'
import { getUnlockedMilestones, saveUnlockedMilestones } from '../collection/collectionDB'
import { worldRef } from '../../engine/worldRef'
import { pushJournal } from '../../engine/journal'
import { audio } from '../../engine/audioEngine'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { MILESTONES } from './milestoneDefinitions'

/** Bonus RP for filling the whole album, paid once. */
export const ALBUM_REWARD = 250

interface MilestoneState {
  unlocked: Set<string>
  loaded: boolean
  toastQueue: Milestone[]
  load: () => Promise<void>
  unlock: (milestones: Milestone[]) => void
  dismissToast: () => void
}

// One shared in-flight load, same as the rewards store.
let loadPromise: Promise<void> | null = null

export const useMilestoneStore = create<MilestoneState>((set, get) => ({
  unlocked: new Set(),
  loaded: false,
  toastQueue: [],

  load: async () => {
    if (get().loaded) return
    if (loadPromise) return loadPromise
    loadPromise = (async () => {
      try {
        const ids = await getUnlockedMilestones()
        // Merge, don't replace: an unlock can land while the read is in flight,
        // and replacing the set would drop it.
        set((state) => ({ unlocked: new Set([...ids, ...state.unlocked]), loaded: true }))
      } catch (err) {
        // Keep `loaded` false: unlocking on top of an unread record would
        // persist only the new ids and wipe the whole trophy shelf.
        console.error('Failed to load milestones', err)
      } finally {
        loadPromise = null
      }
    })()
    return loadPromise
  },

  unlock: (milestones) => {
    const current = get().unlocked
    const fresh = milestones.filter((milestone) => !current.has(milestone.id))
    if (fresh.length === 0) return

    const next = new Set(current)
    for (const milestone of fresh) next.add(milestone.id)

    set((state) => ({ unlocked: next, toastQueue: [...state.toastQueue, ...fresh] }))
    if (get().loaded) {
      saveUnlockedMilestones([...next]).catch((err) =>
        console.error('Failed to save milestones', err),
      )
    } else {
      // Never write without having read first: load, then merge the in-memory
      // set (which now includes the fresh unlocks) and save that.
      void get().load().then(() => {
        if (get().loaded) {
          saveUnlockedMilestones([...get().unlocked]).catch((err) =>
            console.error('Failed to save milestones', err),
          )
        }
      })
    }

    for (const milestone of fresh) {
      pushJournal(worldRef.current, {
        type: 'MILESTONE',
        textKey: 'milestone',
        data: { name: milestone.name },
      })
      void useRewardsStore.getState().awardOnce(`milestone:${milestone.id}`, milestone.reward)
    }
    if (MILESTONES.every((milestone) => next.has(milestone.id))) {
      void useRewardsStore.getState().awardOnce('milestone-album', ALBUM_REWARD)
    }
    audio.playUIPop()
  },

  dismissToast: () => set((state) => ({ toastQueue: state.toastQueue.slice(1) })),
}))
