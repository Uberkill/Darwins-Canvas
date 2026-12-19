import { beforeEach, describe, expect, it } from 'vitest'
import {
  CLAN_CAP, CLAN_COLORS, CLAN_JOIN_RADIUS, CLAN_KINSHIP_WARMTH, CLAN_SCHISM_AT, CLAN_SCHISM_TO,
  createClan, ensureCreatureClan, getClan, memberCounts, tickClans,
} from './clans'
import { getRelation } from './relations'
import { spawnCreature } from './entityManager'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

describe('clans', () => {
  let world: WorldState

  beforeEach(() => {
    world = createMockWorld()
    world.clans = []
    world.journal = []
  })

  it('founds clans with deterministic names and palette colours', () => {
    const a = createClan(world)
    const b = createClan(world)

    expect(a.name).toBe('Ember Kin')
    expect(b.name).toBe('Moss Kin')
    expect(a.color).toBe(CLAN_COLORS[0])
    expect(b.color).toBe(CLAN_COLORS[1])
    expect(a.foundedAt).toBe(world.totalTime)
  })

  it('suffixes a name that is already taken', () => {
    createClan(world) // Ember Kin
    createClan(world) // Moss Kin
    world.clans!.shift() // the registry index rolls back to 1
    const again = createClan(world)
    expect(again.name).toBe('Moss Kin 2')
  })

  it('keeps a valid inherited clan', () => {
    const clan = createClan(world)
    const creature = createMockCreature({ clanId: clan.id })

    expect(ensureCreatureClan(world, creature)?.id).toBe(clan.id)
    expect(world.clans).toHaveLength(1)
  })

  it('joins the nearest same-diet clan in range', () => {
    const clan = createClan(world)
    const founder = createMockCreature({ clanId: clan.id, diet: 'HERBIVORE', x: 100, y: 100 })
    world.creatures.push(founder)
    const newcomer = createMockCreature({ diet: 'HERBIVORE', x: 150, y: 100 })

    ensureCreatureClan(world, newcomer)

    expect(newcomer.clanId).toBe(clan.id)
  })

  it("joins another diet's clan when no same-diet clan is in range", () => {
    const clan = createClan(world)
    world.creatures.push(createMockCreature({ clanId: clan.id, diet: 'CARNIVORE', x: 100, y: 100 }))
    const herbivore = createMockCreature({ diet: 'HERBIVORE', x: 120, y: 100 })

    ensureCreatureClan(world, herbivore)

    expect(herbivore.clanId).toBe(clan.id)
    expect(world.clans).toHaveLength(1)
  })

  it('founds a clan when nobody is nearby', () => {
    const clan = createClan(world)
    world.creatures.push(createMockCreature({ clanId: clan.id, diet: 'HERBIVORE', x: 10, y: 10 }))
    const lonely = createMockCreature({ diet: 'HERBIVORE', x: 10 + CLAN_JOIN_RADIUS + 10, y: 10 })

    ensureCreatureClan(world, lonely)

    expect(lonely.clanId).not.toBe(clan.id)
    expect(world.clans).toHaveLength(2)
  })

  it('joins the smallest living clan at the registry cap', () => {
    for (let i = 0; i < CLAN_CAP; i++) createClan(world)
    world.creatures = world.clans!.map((clan, i) =>
      createMockCreature({ clanId: clan.id, x: i * 10, y: 0, diet: i === 0 ? 'HERBIVORE' : 'CARNIVORE' }))
    const newcomer = createMockCreature({ diet: 'OMNIVORE', x: 0, y: 0 })

    ensureCreatureClan(world, newcomer)

    expect(world.clans).toHaveLength(CLAN_CAP)
    expect(world.clans![0].id).toBe(newcomer.clanId)
  })

  it('drops the oldest record when every clan is extinct', () => {
    for (let i = 0; i < CLAN_CAP; i++) createClan(world)
    for (const clan of world.clans!) clan.extinctAt = 0
    const oldest = world.clans![0].id
    const newcomer = createMockCreature()

    ensureCreatureClan(world, newcomer)

    expect(world.clans).toHaveLength(CLAN_CAP)
    expect(world.clans!.some((clan) => clan.id === oldest)).toBe(false)
    expect(getClan(world, newcomer.clanId)).toBeDefined()
  })

  it('assigns a clan on spawn', () => {
    const creature = createMockCreature()
    spawnCreature(world, creature)

    expect(creature.clanId).toBeDefined()
    expect(world.clans).toHaveLength(1)
  })

  it('counts living members per clan', () => {
    const a = createClan(world)
    const b = createClan(world)
    world.creatures = [
      createMockCreature({ clanId: a.id }),
      createMockCreature({ clanId: a.id }),
      createMockCreature({ clanId: b.id }),
      createMockCreature(),
    ]

    const counts = memberCounts(world)
    expect(counts.get(a.id)).toBe(2)
    expect(counts.get(b.id)).toBe(1)
    expect(counts.size).toBe(2)
  })

  it('marks a clan extinct once, with one journal line', () => {
    const clan = createClan(world)
    world.creatures = []

    tickClans(world)
    tickClans(world)

    expect(clan.extinctAt).toBe(world.totalTime)
    expect(world.journal!.filter((entry) => entry.textKey === 'clanFaded')).toHaveLength(1)
  })

  it('leaves a clan with living members alive', () => {
    const clan = createClan(world)
    world.creatures = [createMockCreature({ clanId: clan.id })]

    tickClans(world)

    expect(clan.extinctAt).toBeUndefined()
    expect(world.journal).toHaveLength(0)
  })

  it('does nothing without a registry', () => {
    world.clans = undefined
    expect(() => tickClans(world)).not.toThrow()
  })

  it('splits an oversized clan into a daughter that inherits half', () => {
    const clan = createClan(world)
    clan.discovered = ['FORAGING', 'FIRE']
    clan.culture = 10
    clan.stockpile = { wood: 10, stone: 4 }
    for (let i = 0; i <= CLAN_SCHISM_AT; i++) {
      world.creatures.push(createMockCreature({ clanId: clan.id, x: i * 10, y: 0 }))
    }

    tickClans(world)

    const daughter = world.clans![1]
    expect(world.creatures.filter((c) => c.clanId === clan.id)).toHaveLength(CLAN_SCHISM_TO)
    expect(world.creatures.filter((c) => c.clanId === daughter.id)).toHaveLength(CLAN_SCHISM_AT + 1 - CLAN_SCHISM_TO)
    expect(daughter.discovered).toEqual(['FORAGING'])
    expect(daughter.culture).toBe(5)
    expect(clan.culture).toBe(5)
    expect(daughter.stockpile).toEqual({ wood: 5, stone: 2 })
    expect(clan.stockpile).toEqual({ wood: 5, stone: 2 })
    expect(getRelation(world, clan.id, daughter.id)).toBe(CLAN_KINSHIP_WARMTH)
    expect(world.journal?.some((entry) => entry.textKey === 'clanSchism')).toBe(true)
  })

  it('does not split a clan exactly at the threshold', () => {
    const clan = createClan(world)
    for (let i = 0; i < CLAN_SCHISM_AT; i++) {
      world.creatures.push(createMockCreature({ clanId: clan.id, x: i * 10, y: 0 }))
    }

    tickClans(world)

    expect(world.clans).toHaveLength(1)
  })

  it('prefers a same-diet clan over a nearer foreign one when both are in range', () => {
    const foreign = createClan(world)
    const kin = createClan(world)
    world.creatures.push(createMockCreature({ clanId: foreign.id, diet: 'CARNIVORE', x: 130, y: 100 }))
    world.creatures.push(createMockCreature({ clanId: kin.id, diet: 'HERBIVORE', x: 200, y: 100 }))
    const newcomer = createMockCreature({ diet: 'HERBIVORE', x: 100, y: 100 })

    ensureCreatureClan(world, newcomer)

    expect(newcomer.clanId).toBe(kin.id)
  })
})
