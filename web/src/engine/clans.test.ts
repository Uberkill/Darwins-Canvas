import { beforeEach, describe, expect, it } from 'vitest'
import {
  CLAN_CAP, CLAN_COLORS, CLAN_JOIN_RADIUS, createClan, ensureCreatureClan,
  getClan, memberCounts, tickClans,
} from './clans'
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

  it('does not join a clan of another diet', () => {
    const clan = createClan(world)
    world.creatures.push(createMockCreature({ clanId: clan.id, diet: 'CARNIVORE', x: 100, y: 100 }))
    const herbivore = createMockCreature({ diet: 'HERBIVORE', x: 120, y: 100 })

    ensureCreatureClan(world, herbivore)

    expect(herbivore.clanId).not.toBe(clan.id)
    expect(world.clans).toHaveLength(2)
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
})
