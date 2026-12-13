import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { useMilestoneStore } from './useMilestoneStore'
import { MILESTONES } from './milestoneDefinitions'
import { getCollectionDB, getUnlockedMilestones } from '../collection/collectionDB'
import { worldRef } from '../../engine/worldRef'
import { useRewardsStore } from '../rewards/useRewardsStore'

async function clearProgress(): Promise<void> {
  const db = await getCollectionDB()
  await new Promise<void>((resolve) => {
    const tx = db.transaction('collection_progress', 'readwrite')
    tx.objectStore('collection_progress').clear()
    tx.oncomplete = () => resolve()
  })
}

async function waitForUnlocked(id: string): Promise<string[] | undefined> {
  for (let i = 0; i < 20; i++) {
    const unlocked = await getUnlockedMilestones()
    if (unlocked.includes(id)) return unlocked
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  return undefined
}

describe('useMilestoneStore', () => {
  beforeEach(async () => {
    useMilestoneStore.setState({ unlocked: new Set(), loaded: false, toastQueue: [] })
    worldRef.current.journal = []
    await clearProgress()
  })

  it('unlocks once, queues a toast, journals the event and persists', async () => {
    const milestone = MILESTONES[0]

    useMilestoneStore.getState().unlock([milestone])
    useMilestoneStore.getState().unlock([milestone])

    const state = useMilestoneStore.getState()
    expect(state.unlocked.has(milestone.id)).toBe(true)
    expect(state.toastQueue).toHaveLength(1)
    expect(worldRef.current.journal?.some((entry) => entry.type === 'MILESTONE')).toBe(true)
    expect(await waitForUnlocked(milestone.id)).toContain(milestone.id)
  })

  it('pays a one-time bonus for completing the album', async () => {
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [], awarded: [], loaded: false })

    useMilestoneStore.getState().unlock(MILESTONES)

    for (let i = 0; i < 30 && !useRewardsStore.getState().awarded.includes('milestone-album'); i++) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    expect(useRewardsStore.getState().awarded).toContain('milestone-album')
  })

  it('dismisses the head of the toast queue', () => {
    useMilestoneStore.getState().unlock([MILESTONES[0], MILESTONES[1]])
    expect(useMilestoneStore.getState().toastQueue).toHaveLength(2)
    useMilestoneStore.getState().dismissToast()
    expect(useMilestoneStore.getState().toastQueue).toHaveLength(1)
  })
})
