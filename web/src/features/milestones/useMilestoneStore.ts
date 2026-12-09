import { create } from 'zustand'
import type { Milestone } from './milestoneDefinitions'
import { getUnlockedMilestones, saveUnlockedMilestones } from '../collection/collectionDB'
import { worldRef } from '../../engine/worldRef'
import { pushJournal } from '../../engine/journal'
import { audio } from '../../engine/audioEngine'
import { useRewardsStore } from '../rewards/useRewardsStore'

interface MilestoneState {
  unlocked: Set<string>
  loaded: boolean
  toastQueue: Milestone[]
  load: () => Promise<void>
  unlock: (milestones: Milestone[]) => void
  dismissToast: () => void
}

export const useMilestoneStore = create<MilestoneState>((set, get) => ({
  unlocked: new Set(),
  loaded: false,
  toastQueue: [],

  load: async () => {
    if (get().loaded) return
    try {
      const ids = await getUnlockedMilestones()
      set({ unlocked: new Set(ids), loaded: true })
    } catch (err) {
      console.error('Failed to load milestones', err)
      set({ loaded: true })
    }
  },

  unlock: (milestones) => {
    const current = get().unlocked
    const fresh = milestones.filter((milestone) => !current.has(milestone.id))
    if (fresh.length === 0) return

    const next = new Set(current)
    for (const milestone of fresh) next.add(milestone.id)

    set((state) => ({ unlocked: next, toastQueue: [...state.toastQueue, ...fresh] }))
    saveUnlockedMilestones([...next]).catch((err) =>
      console.error('Failed to save milestones', err),
    )

    for (const milestone of fresh) {
      pushJournal(worldRef.current, {
        type: 'MILESTONE',
        textKey: 'milestone',
        data: { name: milestone.name },
      })
      void useRewardsStore.getState().awardOnce(`milestone:${milestone.id}`, milestone.reward)
    }
    audio.playUIPop()
  },

  dismissToast: () => set((state) => ({ toastQueue: state.toastQueue.slice(1) })),
}))
