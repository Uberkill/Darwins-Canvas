import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { getCollectionDB, saveRewards } from '../collection/collectionDB'
import { RESEARCH_NODES } from './researchConfig'
import {
  availablePoints, canAffordNode, isGodToolUnlocked, isNodeAvailable, isNodeOwned,
  purchaseResearchNode, researchNode, researchTotals,
} from './researchEffects'

const node = (id: string) => RESEARCH_NODES.find((candidate) => candidate.id === id)!

async function clearProgress(): Promise<void> {
  const db = await getCollectionDB()
  await new Promise<void>((resolve) => {
    const tx = db.transaction('collection_progress', 'readwrite')
    tx.objectStore('collection_progress').clear()
    tx.oncomplete = () => resolve()
  })
}

describe('researchTotals', () => {
  it('returns neutral totals with nothing owned', () => {
    const totals = researchTotals([])
    expect(totals).toMatchObject({ pins: 0, plants: 0, creatures: 0, thicketRadius: 1, brushBonus: 0 })
    expect(totals.tools.size).toBe(0)
    expect(totals.decals.size).toBe(0)
  })

  it('sums every effect kind from the owned nodes', () => {
    const totals = researchTotals([
      'research:fertile-start',
      'research:field-notebook',
      'research:pack-bond',
      'research:bloom-tool',
      'research:deep-thicket',
      'research:thermal-eye',
      'research:tusk-jaw',
      'research:cartographer',
    ])
    expect(totals.pins).toBe(1)
    expect(totals.plants).toBe(12)
    expect(totals.creatures).toBe(1)
    expect(totals.thicketRadius).toBe(2)
    expect(totals.brushBonus).toBe(4)
    expect(totals.tools.has('BLOOM')).toBe(true)
    expect([...totals.decals].sort()).toEqual(['THERMAL_EYE', 'TUSK_JAW'])
  })

  it('ignores ids that are not research nodes', () => {
    const totals = researchTotals(['color-coral', 'research:unknown'])
    expect(totals.pins).toBe(0)
    expect(totals.tools.size).toBe(0)
  })
})

describe('node helpers', () => {
  it('finds a node by id', () => {
    expect(researchNode('research:field-notebook')?.name).toBe('Field Notebook')
    expect(researchNode('nope')).toBeUndefined()
  })

  it('reports owned and available states', () => {
    const bloom = node('research:bloom-tool')
    expect(isNodeOwned([], bloom)).toBe(false)
    expect(isNodeAvailable([], bloom)).toBe(false)
    expect(isNodeAvailable(['research:fertile-start'], bloom)).toBe(true)
    expect(isNodeOwned(['research:bloom-tool'], bloom)).toBe(true)
    expect(isNodeAvailable(['research:bloom-tool'], bloom)).toBe(false)
  })

  it('treats a node without a prerequisite as available', () => {
    expect(isNodeAvailable([], node('research:fertile-start'))).toBe(true)
  })

  it('clamps the spendable balance and checks affordability', () => {
    expect(availablePoints(80, 30)).toBe(50)
    expect(availablePoints(10, 30)).toBe(0)
    expect(canAffordNode(60, node('research:bloom-tool'))).toBe(true)
    expect(canAffordNode(59, node('research:bloom-tool'))).toBe(false)
  })

  it('gates god tools that require research', () => {
    expect(isGodToolUnlocked('POINTER', [])).toBe(true)
    expect(isGodToolUnlocked('BLOOM', [])).toBe(false)
    expect(isGodToolUnlocked('BLOOM', ['research:bloom-tool'])).toBe(true)
  })
})

describe('purchaseResearchNode', () => {
  beforeEach(async () => {
    useRewardsStore.setState({ points: 0, spent: 0, unlocks: [], awarded: [], loaded: true })
    await clearProgress()
  })

  it('rejects an unknown node', async () => {
    expect(await purchaseResearchNode('research:nope')).toBe(false)
  })

  it('rejects a node whose prerequisite is missing', async () => {
    useRewardsStore.setState({ points: 100 })
    expect(await purchaseResearchNode('research:bloom-tool')).toBe(false)
    expect(useRewardsStore.getState().unlocks).toEqual([])
  })

  it('rejects an unaffordable node', async () => {
    useRewardsStore.setState({ points: 10 })
    expect(await purchaseResearchNode('research:fertile-start')).toBe(false)
    expect(useRewardsStore.getState().unlocks).toEqual([])
  })

  it('buys an available node once', async () => {
    useRewardsStore.setState({ points: 100 })
    expect(await purchaseResearchNode('research:fertile-start')).toBe(true)
    expect(useRewardsStore.getState().unlocks).toEqual(['research:fertile-start'])
    expect(useRewardsStore.getState().spent).toBe(30)

    expect(await purchaseResearchNode('research:fertile-start')).toBe(false)
  })

  it('loads the rewards before checking prerequisites', async () => {
    await saveRewards({ points: 100, spent: 0, unlocks: [], awarded: [] })
    useRewardsStore.setState({ loaded: false, points: 0, spent: 0, unlocks: [] })
    expect(await purchaseResearchNode('research:fertile-start')).toBe(true)
  })
})
