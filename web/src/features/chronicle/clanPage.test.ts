import { describe, expect, it } from 'vitest'
import { buildClanPages } from './clanPage'
import { createMockCreature, createMockWorld } from '../../test/factories'

function world() {
  const result = createMockWorld()
  result.clans = [
    { id: 'a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 0, culture: 12.7, devotion: 8, discovered: ['FORAGING'] },
    { id: 'b', name: 'Moss Folk', color: '#00D8A1', foundedAt: 0 },
    { id: 'dead', name: 'Old Folk', color: '#FFFFFF', foundedAt: 0, extinctAt: 5 },
  ]
  result.creatures = [
    createMockCreature({ id: 'c1', clanId: 'a', knowledge: ['FORAGING'] }),
    createMockCreature({ id: 'c2', clanId: 'a' }),
    createMockCreature({ id: 'c3', clanId: 'b' }),
  ]
  result.structures = [
    { id: 's1', type: 'NEST', x: 0, y: 0, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
    { id: 's2', type: 'FARM', x: 0, y: 0, clanId: 'a', health: 1, maxHealth: 1, progress: 1, wood: 0 },
  ]
  result.relations = [
    { a: 'a', b: 'b', value: 55 },
    { a: 'a', b: 'dead', value: -80 },
  ]
  result.journal = []
  return result
}

describe('buildClanPages', () => {
  it('consolidates a clan page from the live world', () => {
    const pages = buildClanPages(world())
    const ember = pages.find((page) => page.id === 'a')!

    expect(ember.members).toBe(2)
    expect(ember.stage.label).toBe('Settlement')
    expect(ember.structures).toEqual(['Nest', 'Farm'])
    expect(ember.known).toEqual(['FORAGING'])
    expect(ember.culture).toBe(12)
    expect(ember.devotion).toBe(8)
    expect(ember.allies).toEqual([{ name: 'Moss Folk', value: 55 }])
    expect(ember.rivals).toEqual([])
  })

  it('skips extinct clans and sorts the living', () => {
    const pages = buildClanPages(world())

    expect(pages.map((page) => page.id)).not.toContain('dead')
    expect(pages[0].id).toBe('a')
  })
})
