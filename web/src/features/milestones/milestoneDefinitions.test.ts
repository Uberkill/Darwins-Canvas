import { describe, it, expect } from 'vitest'
import { MILESTONES, type MilestoneContext } from './milestoneDefinitions'
import { digestWorld } from '../../utils/worldDigest'
import type { WorldState } from '../../types'

const milestone = (id: string) => MILESTONES.find((m) => m.id === id)!

const context = (over: Partial<MilestoneContext> = {}): MilestoneContext => ({
  digest: digestWorld([]),
  journal: [],
  world: { totalTime: 0 } as WorldState,
  ...over,
})

describe('milestone definitions', () => {
  it('first-blood needs a kill', () => {
    expect(milestone('first-blood').check(context())).toBe(false)
    expect(milestone('first-blood').check(context({
      journal: [{ t: 1, type: 'KILL', textKey: 'kill' }],
    }))).toBe(true)
  })

  it('every milestone pays a reward', () => {
    for (const entry of MILESTONES) expect(entry.reward).toBeGreaterThan(0)
  })

  it('first-release needs the player to summon a creature', () => {
    expect(milestone('first-release').check(context())).toBe(false)
    expect(milestone('first-release').check(context({
      journal: [{ t: 1, type: 'PLAYER_TOOL', textKey: 'feed' }],
    }))).toBe(false)
    expect(milestone('first-release').check(context({
      journal: [{ t: 1, type: 'PLAYER_TOOL', textKey: 'summon' }],
    }))).toBe(true)
  })

  it('first-meal needs a creature that has eaten', () => {
    const world = (foodEaten: number) => ({
      creatures: [{ foodEaten }],
    }) as unknown as WorldState
    expect(milestone('first-meal').check(context({ world: world(0) }))).toBe(false)
    expect(milestone('first-meal').check(context({ world: world(1) }))).toBe(true)
  })

  it('first-birth needs a second generation', () => {
    const digest = digestWorld([])
    expect(milestone('first-birth').check(context({ digest: { ...digest, maxGeneration: 1 } }))).toBe(false)
    expect(milestone('first-birth').check(context({ digest: { ...digest, maxGeneration: 2 } }))).toBe(true)
  })

  it('apex needs a level 10 event', () => {
    const levelUp = (level: number) => context({
      journal: [{ t: 1, type: 'LEVEL_UP', textKey: 'levelUp', data: { level } }],
    })
    expect(milestone('apex').check(levelUp(5))).toBe(false)
    expect(milestone('apex').check(levelUp(10))).toBe(true)
  })

  it('thriving needs 100 creatures', () => {
    const digest = digestWorld([])
    expect(milestone('thriving').check(context({ digest: { ...digest, total: 99 } }))).toBe(false)
    expect(milestone('thriving').check(context({ digest: { ...digest, total: 100 } }))).toBe(true)
  })

  it('dynasty needs generation 10', () => {
    const digest = digestWorld([])
    expect(milestone('dynasty').check(context({ digest: { ...digest, maxGeneration: 9 } }))).toBe(false)
    expect(milestone('dynasty').check(context({ digest: { ...digest, maxGeneration: 10 } }))).toBe(true)
  })

  it('balanced accepts B or better', () => {
    const digest = digestWorld([])
    expect(milestone('balanced').check(context({ digest: { ...digest, grade: 'C' } }))).toBe(false)
    expect(milestone('balanced').check(context({ digest: { ...digest, grade: 'B' } }))).toBe(true)
  })

  it('drought-survivor needs a full drought and all diets alive', () => {
    const digest = digestWorld([])
    const allAlive = { ...digest, herbivores: 1, carnivores: 1, omnivores: 1 }
    const drought = [{ t: 10, type: 'WEATHER' as const, textKey: 'weather', data: { weather: 'drought' } }]

    expect(milestone('drought-survivor').check(context({ journal: [], digest: allAlive }))).toBe(false)
    expect(milestone('drought-survivor').check(context({
      journal: drought, digest: allAlive, world: { totalTime: 69 } as WorldState,
    }))).toBe(false)
    expect(milestone('drought-survivor').check(context({
      journal: drought, digest: allAlive, world: { totalTime: 70 } as WorldState,
    }))).toBe(true)
    expect(milestone('drought-survivor').check(context({
      journal: drought,
      digest: { ...allAlive, carnivores: 0 },
      world: { totalTime: 70 } as WorldState,
    }))).toBe(false)
  })

  it('circle-of-life needs an extinction event', () => {
    expect(milestone('circle-of-life').check(context())).toBe(false)
    expect(milestone('circle-of-life').check(context({
      journal: [{ t: 1, type: 'EXTINCTION', textKey: 'extinction' }],
    }))).toBe(true)
  })
})
