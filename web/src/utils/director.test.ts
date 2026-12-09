import { describe, it, expect } from 'vitest'
import { collectDirectorCandidates, pickDirectorPrompt, type DirectorContext } from './director'
import { digestWorld } from './worldDigest'
import { createMockCreature } from '../test/factories'

const context = (over: Partial<DirectorContext> = {}): DirectorContext => ({
  creatures: [],
  digest: digestWorld([]),
  weather: 'CLEAR',
  time: 100,
  cooldowns: {},
  ...over,
})

describe('director', () => {
  it('points at the most starving creature', () => {
    const creatures = [
      createMockCreature({ id: 'a', name: 'A', hunger: 40 }),
      createMockCreature({ id: 'b', name: 'B', hunger: 5 }),
    ]
    const candidates = collectDirectorCandidates(context({ creatures }))
    const starving = candidates.find((c) => c.id === 'starving')!
    expect(starving.creatureId).toBe('b')
    expect(starving.text).toContain('B')
  })

  it('warns when a diet is nearly extinct but not when it is already gone', () => {
    const two = collectDirectorCandidates(context({ digest: { ...digestWorld([]), carnivores: 2 } }))
    expect(two.some((c) => c.id === 'carnivore-risk')).toBe(true)

    const none = collectDirectorCandidates(context({ digest: { ...digestWorld([]), carnivores: 0 } }))
    expect(none.some((c) => c.id === 'carnivore-risk')).toBe(false)
  })

  it('reacts to drought and crowding', () => {
    const drought = collectDirectorCandidates(context({ weather: 'DROUGHT' }))
    expect(drought.some((c) => c.id === 'drought')).toBe(true)

    const crowded = collectDirectorCandidates(context({ digest: { ...digestWorld([]), total: 60 } }))
    expect(crowded.some((c) => c.id === 'crowded')).toBe(true)
  })

  it('skips candidates on cooldown', () => {
    const digest = { ...digestWorld([]), carnivores: 1 }
    expect(pickDirectorPrompt(context({ digest }))?.id).toBe('carnivore-risk')
    expect(pickDirectorPrompt(context({ digest, cooldowns: { 'carnivore-risk': 500 } }))).toBeNull()
  })

  it('prefers the highest priority candidate', () => {
    const creatures = [createMockCreature({ id: 'a', hunger: 0 })]
    const digest = { ...digestWorld([]), carnivores: 1 }
    expect(pickDirectorPrompt(context({ creatures, digest }))?.id).toBe('carnivore-risk')
  })

  it('points at expeditions after three minutes', () => {
    expect(pickDirectorPrompt(context({ time: 179 }))).toBeNull()
    expect(pickDirectorPrompt(context({ time: 180 }))?.id).toBe('try-expeditions')
  })

  it('flags a low-diversity boom', () => {
    const booming = { ...digestWorld([]), grade: 'D' as const, total: 30 }
    expect(pickDirectorPrompt(context({ digest: booming }))?.id).toBe('low-diversity')

    const tiny = { ...digestWorld([]), grade: 'D' as const, total: 5 }
    expect(pickDirectorPrompt(context({ digest: tiny }))).toBeNull()
  })
})
