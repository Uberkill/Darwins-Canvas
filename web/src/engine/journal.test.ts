import { describe, it, expect } from 'vitest'
import { pushJournal, formatJournalEntry, JOURNAL_CAP } from './journal'
import type { WorldState } from '../types'

const asWorld = (): WorldState => ({ totalTime: 12 } as WorldState)

describe('journal', () => {
  it('stamps the world time and caps entries', () => {
    const world = asWorld()
    for (let i = 0; i < JOURNAL_CAP + 3; i++) {
      pushJournal(world, { type: 'WEATHER', textKey: 'weather', data: { weather: 'rain' } })
    }
    expect(world.journal).toHaveLength(JOURNAL_CAP)
    expect(world.journal![0].t).toBe(12)
  })

  it('formats templates with their data', () => {
    expect(formatJournalEntry({
      t: 1, type: 'KILL', textKey: 'kill',
      data: { predator: 'Fang', prey: 'Hopper' },
    })).toBe('Fang hunted Hopper')

    expect(formatJournalEntry({
      t: 1, type: 'EXTINCTION', textKey: 'extinction', data: { diet: 'carnivore' },
    })).toBe('The carnivore population went extinct')

    expect(formatJournalEntry({ t: 1, type: 'PLAYER_TOOL', textKey: 'feed' }))
      .toBe('You planted food')
  })

  it('falls back to the template key when unknown', () => {
    expect(formatJournalEntry({ t: 1, type: 'PERISHED', textKey: 'mysteryEvent' }))
      .toBe('mysteryEvent')
  })

  it('formats every known template', () => {
    const cases: Array<[string, Record<string, string | number>, RegExp]> = [
      ['oldAge', { name: 'Aged' }, /Aged died of old age/],
      ['perished', { name: 'Weak' }, /Weak perished/],
      ['newGeneration', { generation: 3, name: 'Mom' }, /Generation 3 was born/],
      ['levelUp', { name: 'Strong', level: 4 }, /reached level 4/],
      ['immigration', { name: 'Wanderer', diet: 'omnivore' }, /migrated in as a omnivore/],
      ['weather', { weather: 'storm' }, /Weather turned to storm/],
      ['smite', { name: 'Target' }, /You smote Target/],
      ['heal', { name: 'Hurt' }, /You healed Hurt/],
      ['lure', {}, /lured/],
      ['clone', { name: 'Copy' }, /You cloned Copy/],
      ['summon', { name: 'New' }, /You released New/],
      ['milestone', { name: 'First steps' }, /Milestone unlocked/],
      ['bossFell', { name: 'Big One' }, /Boss Big One has fallen/],
      ['matedBirth', { name: 'Baby', parents: 'A and B' }, /born to A and B/],
      ['diplomacyGift', { a: 'Ember', b: 'Moss' }, /blessed the bond between the Ember clan and the Moss clan/],
      ['diplomacyIncite', { a: 'Ember', b: 'Moss' }, /turned the Ember clan against the Moss clan/],
      ['diplomacyPeace', { a: 'Ember', b: 'Moss' }, /brokered peace between the Ember clan and the Moss clan/],
      ['divineRain', {}, /brought the rain/],
      ['divineMeteor', {}, /called down a meteor/],
      ['eventMeteor', {}, /meteor/i],
      ['eventPlague', {}, /plague/i],
      ['eventBloom', {}, /bloomed/i],
      ['eventMigration', {}, /migrants/i],
      ['eventColdSnap', {}, /cold snap/i],
    ]
    for (const [textKey, data, expected] of cases) {
      expect(formatJournalEntry({ t: 1, type: 'EVENT', textKey, data })).toMatch(expected)
    }
  })
})
