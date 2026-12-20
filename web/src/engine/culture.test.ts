import { beforeEach, describe, expect, it } from 'vitest'
import {
  addCulture, CULTURE_PER_KNOWLEDGE, inheritedKnowledge, KNOWLEDGE, knows, knownBy,
  shareKnowledge, teachKnowledge, TEACH_RADIUS,
} from './culture'
import { createClan } from './clans'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

describe('culture', () => {
  let world: WorldState

  beforeEach(() => {
    world = createMockWorld()
    world.clans = []
    world.creatures = []
    world.journal = []
  })

  it('credits the clan and discovers the first meme at the threshold', () => {
    const clan = createClan(world)
    const creature = createMockCreature({ clanId: clan.id })

    addCulture(world, creature, CULTURE_PER_KNOWLEDGE)

    expect(clan.culture).toBe(CULTURE_PER_KNOWLEDGE)
    expect(clan.discovered).toEqual(['FORAGING'])
    expect(creature.knowledge).toEqual(['FORAGING'])
    expect(world.journal!.some((entry) => entry.textKey === 'clanDiscovery')).toBe(true)
  })

  it('passes a held meme to another clan through trade', () => {
    const teacher = createClan(world)
    const student = createClan(world)
    teacher.discovered = ['FORAGING']
    const holder = createMockCreature({ clanId: teacher.id, knowledge: ['FORAGING'] })
    const learner = createMockCreature({ clanId: student.id })
    world.creatures = [holder, learner]

    expect(shareKnowledge(world, teacher.id, student.id)).toBe('FORAGING')
    expect(student.discovered).toEqual(['FORAGING'])
    expect(learner.knowledge).toEqual(['FORAGING'])
    expect(world.journal!.some((entry) => entry.textKey === 'clanTradedKnowledge')).toBe(true)

    // Already shared: nothing else to give.
    expect(shareKnowledge(world, teacher.id, student.id)).toBeUndefined()
  })

  it('does not trade a meme with no living holder', () => {
    const teacher = createClan(world)
    const student = createClan(world)
    teacher.discovered = ['FORAGING']
    world.creatures = [createMockCreature({ clanId: student.id })]

    expect(shareKnowledge(world, teacher.id, student.id)).toBeUndefined()
    expect(student.discovered).toBeUndefined()
  })

  it('does nothing for a creature without a clan', () => {
    const creature = createMockCreature()
    addCulture(world, creature, 100)
    expect(creature.knowledge).toBeUndefined()
  })

  it('discovers one meme per threshold, in order', () => {
    const clan = createClan(world)
    const creature = createMockCreature({ clanId: clan.id })

    addCulture(world, creature, 10)
    addCulture(world, creature, 5) // 15 < 20, the second threshold
    expect(clan.discovered).toEqual(['FORAGING'])

    addCulture(world, creature, 5)
    expect(clan.discovered).toEqual(['FORAGING', 'KINSHIP'])
    expect(creature.knowledge).toEqual(['FORAGING', 'KINSHIP'])
  })

  it('stops discovering when everything is known', () => {
    const clan = createClan(world)
    const creature = createMockCreature({ clanId: clan.id })
    clan.discovered = KNOWLEDGE.map((entry) => entry.id)

    addCulture(world, creature, 1000)

    expect(creature.knowledge).toBeUndefined()
  })

  it('teaches a meme to a nearby clan mate', () => {
    const clan = createClan(world)
    const holder = createMockCreature({ clanId: clan.id, knowledge: ['FORAGING'], x: 100, y: 100 })
    const student = createMockCreature({ clanId: clan.id, x: 150, y: 100 })
    world.creatures = [holder, student]
    clan.discovered = ['FORAGING']

    teachKnowledge(world)

    expect(student.knowledge).toEqual(['FORAGING'])
  })

  it('does not teach across clans or beyond the radius', () => {
    const clan = createClan(world)
    const other = createClan(world)
    const holder = createMockCreature({ clanId: clan.id, knowledge: ['FORAGING'], x: 0, y: 0 })
    const far = createMockCreature({ clanId: clan.id, x: TEACH_RADIUS + 10, y: 0 })
    const foreigner = createMockCreature({ clanId: other.id, x: 10, y: 0 })
    world.creatures = [holder, far, foreigner]
    clan.discovered = ['FORAGING']

    teachKnowledge(world)

    expect(far.knowledge).toBeUndefined()
    expect(foreigner.knowledge).toBeUndefined()
  })

  it('loses a meme when the last holder is gone, with a journal line', () => {
    const clan = createClan(world)
    world.creatures = [createMockCreature({ clanId: clan.id })]
    clan.discovered = ['FORAGING']

    teachKnowledge(world)

    expect(clan.discovered).toEqual([])
    expect(world.journal!.some((entry) => entry.textKey === 'clanKnowledgeLost')).toBe(true)
  })

  it('ignores clans with no living members (extinction owns that story)', () => {
    const clan = createClan(world)
    clan.discovered = ['FORAGING']

    teachKnowledge(world)

    expect(clan.discovered).toEqual(['FORAGING'])
    expect(world.journal).toHaveLength(0)
  })

  it('inherits the union of both parents, as a fresh array', () => {
    const a = createMockCreature({ knowledge: ['FORAGING'] })
    const b = createMockCreature({ knowledge: ['KINSHIP'] })

    const inherited = inheritedKnowledge(a, b)

    expect([...inherited].sort()).toEqual(['FORAGING', 'KINSHIP'])
    expect(inherited).not.toBe(a.knowledge)
    expect(inheritedKnowledge(createMockCreature())).toEqual([])
  })

  it('reports only memes that still have living holders', () => {
    const clan = createClan(world)
    clan.discovered = ['FORAGING', 'KINSHIP']
    const members = [createMockCreature({ knowledge: ['FORAGING'] })]

    expect(knownBy(members, clan)).toEqual(['FORAGING'])
  })

  it('knows a meme only when the creature carries it', () => {
    const carrier = createMockCreature({ knowledge: ['FIRE'] })

    expect(knows(carrier, 'FIRE')).toBe(true)
    expect(knows(carrier, 'KINSHIP')).toBe(false)
    expect(knows(createMockCreature(), 'FIRE')).toBe(false)
  })
})
