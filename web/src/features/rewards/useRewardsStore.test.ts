import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { useRewardsStore } from './useRewardsStore'
import { getCollectionDB, getRewards } from '../collection/collectionDB'

async function clearProgress(): Promise<void> {
  const db = await getCollectionDB()
  await new Promise<void>((resolve) => {
    const tx = db.transaction('collection_progress', 'readwrite')
    tx.objectStore('collection_progress').clear()
    tx.oncomplete = () => resolve()
  })
}

async function waitForRewards(): Promise<void> {
  for (let i = 0; i < 20; i++) {
    const data = await getRewards()
    if (data.points > 0 || data.unlocks.length > 0) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

describe('useRewardsStore', () => {
  beforeEach(async () => {
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [], awarded: [], loaded: false })
    await clearProgress()
  })

  it('awards a one-time key only once', async () => {
    useRewardsStore.setState({ loaded: true })
    await useRewardsStore.getState().awardOnce('milestone:first-blood', 50)
    await useRewardsStore.getState().awardOnce('milestone:first-blood', 50)
    expect(useRewardsStore.getState().points).toBe(50)
    expect(useRewardsStore.getState().awarded).toEqual(['milestone:first-blood'])
  })

  it('rejects purchases without enough points', async () => {
    useRewardsStore.setState({ points: 30, loaded: true })
    expect(await useRewardsStore.getState().purchase('color-coral', 50)).toBe(false)
    expect(useRewardsStore.getState().spent).toBe(0)
  })

  it('spends once per unlock and survives a reload', async () => {
    useRewardsStore.setState({ points: 100, loaded: true })

    expect(await useRewardsStore.getState().purchase('color-coral', 50)).toBe(true)
    expect(await useRewardsStore.getState().purchase('color-coral', 50)).toBe(false)
    expect(useRewardsStore.getState().spent).toBe(50)

    await waitForRewards()

    // Simulate a fresh session.
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [], awarded: [], loaded: false })
    await useRewardsStore.getState().load()
    expect(useRewardsStore.getState().points).toBe(100)
    expect(useRewardsStore.getState().spent).toBe(50)
    expect(useRewardsStore.getState().unlocks).toEqual(['color-coral'])
  })
})
