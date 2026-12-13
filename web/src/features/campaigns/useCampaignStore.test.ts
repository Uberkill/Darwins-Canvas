import { beforeEach, describe, expect, it } from 'vitest'
import { CAMPAIGN_STORAGE_KEY, useCampaignStore } from './useCampaignStore'
import { CAMPAIGNS } from './campaignDefinitions'

describe('useCampaignStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useCampaignStore.setState({ completed: [] })
  })

  it('records a chapter once and persists it', () => {
    const id = CAMPAIGNS[0].chapters[0].id

    useCampaignStore.getState().complete(id)
    useCampaignStore.getState().complete(id)

    expect(useCampaignStore.getState().completed).toEqual([id])
    expect(JSON.parse(localStorage.getItem(CAMPAIGN_STORAGE_KEY)!)).toEqual([id])
  })

  it('ignores unknown chapters', () => {
    useCampaignStore.getState().complete('campaign:nope:1')

    expect(useCampaignStore.getState().completed).toEqual([])
  })
})
