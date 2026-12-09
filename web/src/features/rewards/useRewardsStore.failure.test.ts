import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../collection/collectionDB', () => ({
  getRewards: vi.fn(),
  saveRewards: vi.fn(),
}))

import { useRewardsStore } from './useRewardsStore'
import { getRewards, saveRewards } from '../collection/collectionDB'

describe('useRewardsStore - failed read', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    ;(saveRewards as any).mockResolvedValue(undefined)
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [], awarded: [], loaded: false })
  })

  it('never writes the zeroed store over the real record', async () => {
    (getRewards as any).mockRejectedValueOnce(new Error('read failed'))

    await useRewardsStore.getState().awardOnce('milestone:x', 50)

    // The award is dropped rather than persisted on top of an unread record.
    expect(useRewardsStore.getState().loaded).toBe(false)
    expect(useRewardsStore.getState().points).toBe(0)
    expect(saveRewards).not.toHaveBeenCalled()
  })

  it('still awards normally after a successful load', async () => {
    (getRewards as any).mockResolvedValue({ points: 10, spent: 0, unlocks: [], awarded: [] })

    await useRewardsStore.getState().awardOnce('milestone:x', 50)

    expect(useRewardsStore.getState().points).toBe(60)
    expect(saveRewards).toHaveBeenCalledTimes(1)
  })
})
