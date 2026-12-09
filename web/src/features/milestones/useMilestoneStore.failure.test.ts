import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../collection/collectionDB', () => ({
  getUnlockedMilestones: vi.fn(),
  saveUnlockedMilestones: vi.fn().mockResolvedValue(undefined),
  // useMilestoneStore pays rewards on unlock, which loads the rewards record.
  getRewards: vi.fn().mockResolvedValue({ points: 0, spent: 0, unlocks: [], awarded: [] }),
  saveRewards: vi.fn().mockResolvedValue(undefined),
}))

import { useMilestoneStore } from './useMilestoneStore'
import { MILESTONES } from './milestoneDefinitions'
import { getUnlockedMilestones, saveUnlockedMilestones } from '../collection/collectionDB'
import { worldRef } from '../../engine/worldRef'

describe('useMilestoneStore - failed read', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    useMilestoneStore.setState({ unlocked: new Set(), loaded: false, toastQueue: [] })
    worldRef.current.journal = []
  })

  it('never saves only the new ids over an unread record', async () => {
    (getUnlockedMilestones as any).mockRejectedValueOnce(new Error('read failed'))

    useMilestoneStore.getState().unlock([MILESTONES[0]])
    await new Promise((resolve) => setTimeout(resolve, 20))

    // Persisting now would wipe every previously unlocked trophy.
    expect(saveUnlockedMilestones).not.toHaveBeenCalled()
    expect(useMilestoneStore.getState().loaded).toBe(false)
  })

  it('merges the unread record with in-memory unlocks after a successful load', async () => {
    (getUnlockedMilestones as any).mockResolvedValue(['existing'])

    useMilestoneStore.getState().unlock([MILESTONES[0]])
    await new Promise((resolve) => setTimeout(resolve, 20))

    const saved = (saveUnlockedMilestones as any).mock.calls[0][0] as string[]
    expect(saved).toEqual(expect.arrayContaining(['existing', MILESTONES[0].id]))
  })
})
