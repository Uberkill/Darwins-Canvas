import { beforeEach, describe, expect, it } from 'vitest'
import { HALL_STORAGE_KEY, MAX_LEGENDS, useHallOfFameStore } from './useHallOfFameStore'
import { createMockCreature, createMockWorld } from '../../test/factories'

describe('useHallOfFameStore', () => {
  beforeEach(() => {
    localStorage.clear()
    useHallOfFameStore.setState({ entries: [] })
  })

  it('records only legendary creatures', () => {
    const world = createMockWorld()
    const ordinary = createMockCreature({ kills: 1, age: 10, level: 1 })

    expect(useHallOfFameStore.getState().record(world, ordinary)).toBe(false)
    expect(useHallOfFameStore.getState().entries).toHaveLength(0)

    expect(useHallOfFameStore.getState().record(world, createMockCreature({ kills: 6 }))).toBe(true)
    expect(useHallOfFameStore.getState().entries).toHaveLength(1)
  })

  it('keeps one entry per creature', () => {
    const world = createMockWorld()
    const legend = createMockCreature({ id: 'legend', kills: 6 })

    useHallOfFameStore.getState().record(world, legend)

    expect(useHallOfFameStore.getState().record(world, legend)).toBe(false)
    expect(useHallOfFameStore.getState().entries).toHaveLength(1)
  })

  it('names the clan and writes the epitaph', () => {
    const world = createMockWorld()
    world.clans = [{ id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0 }]

    useHallOfFameStore.getState().record(world, createMockCreature({ clanId: 'clan-a', kills: 12 }))

    const [entry] = useHallOfFameStore.getState().entries
    expect(entry.clanName).toBe('Ember Kin')
    expect(entry.epitaph).toMatch(/terror/)
  })

  it('keeps the strongest legends and persists them', () => {
    const world = createMockWorld()
    for (let i = 0; i < MAX_LEGENDS + 5; i++) {
      useHallOfFameStore.getState().record(world, createMockCreature({ id: `c${i}`, kills: 5 + i }))
    }

    expect(useHallOfFameStore.getState().entries).toHaveLength(MAX_LEGENDS)
    expect(useHallOfFameStore.getState().entries[0].kills).toBe(5 + MAX_LEGENDS + 4)
    expect(JSON.parse(localStorage.getItem(HALL_STORAGE_KEY)!)).toHaveLength(MAX_LEGENDS)
  })
})
