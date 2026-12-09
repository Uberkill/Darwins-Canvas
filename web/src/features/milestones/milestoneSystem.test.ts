import { describe, it, expect } from 'vitest'
import { evaluateMilestones, buildMilestoneContext } from './milestoneSystem'
import { MILESTONES, type MilestoneContext } from './milestoneDefinitions'
import { digestWorld } from '../../utils/worldDigest'
import type { WorldState } from '../../types'

const context = (over: Partial<MilestoneContext> = {}): MilestoneContext => ({
  digest: digestWorld([]),
  journal: [],
  world: { totalTime: 0, creatures: [] } as unknown as WorldState,
  ...over,
})

describe('milestoneSystem', () => {
  it('returns only unmet milestones whose condition holds', () => {
    const ctx = context({ journal: [{ t: 1, type: 'KILL', textKey: 'kill' }] })

    const fresh = evaluateMilestones(MILESTONES, ctx, new Set())
    expect(fresh.map((m) => m.id)).toEqual(['first-blood'])

    const already = evaluateMilestones(MILESTONES, ctx, new Set(['first-blood']))
    expect(already).toEqual([])
  })

  it('builds a context from the world', () => {
    const world = {
      creatures: [],
      journal: [{ t: 2, type: 'WEATHER', textKey: 'weather' }],
      totalTime: 5,
    } as unknown as WorldState
    const ctx = buildMilestoneContext(world)
    expect(ctx.journal).toHaveLength(1)
    expect(ctx.world).toBe(world)
    expect(ctx.digest.total).toBe(0)
  })
})
