import { beforeEach, describe, expect, it } from 'vitest'
import {
  EXPERIMENTS, EXPERIMENT_WINDOW, startExperiment, tickExperiments,
} from './experiments'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

describe('experiments', () => {
  let world: WorldState

  beforeEach(() => {
    world = createMockWorld()
    world.scratchpad.experiment = undefined
    world.scratchpad.lastExperiment = undefined
    world.journal = []
  })

  it('offers three hypotheses', () => {
    expect(EXPERIMENTS).toHaveLength(3)
  })

  it('applies the treatment and records the baseline', () => {
    world.creatures = [
      createMockCreature({ diet: 'HERBIVORE' }),
      createMockCreature({ id: 'c', diet: 'CARNIVORE' }),
    ]

    expect(startExperiment(world, 'no-carnivores')).toBe(true)

    expect(world.scratchpad.experiment).toMatchObject({ id: 'no-carnivores', baseline: 1 })
    expect(world.scratchpad.deletedCreatureIds.has('c')).toBe(true)
  })

  it('judges against the player\'s own prediction when given one', () => {
    world.creatures = [createMockCreature({ diet: 'HERBIVORE' })]
    startExperiment(world, 'extra-plants', 'DOWN')
    world.totalTime = EXPERIMENT_WINDOW

    tickExperiments(world)

    // Curiously the population did not fall, so the player's guess was wrong.
    expect(world.scratchpad.lastExperiment).toMatchObject({ predicted: 'DOWN', observed: 'UP', correct: false })
  })

  it('runs one experiment at a time', () => {
    startExperiment(world, 'extra-plants')

    expect(startExperiment(world, 'drought')).toBe(false)
    expect(startExperiment(world, 'unknown')).toBe(false)
  })

  it('waits for the window before judging', () => {
    world.creatures = [createMockCreature({ diet: 'HERBIVORE' })]
    startExperiment(world, 'extra-plants')

    world.totalTime = EXPERIMENT_WINDOW - 1
    tickExperiments(world)
    expect(world.scratchpad.lastExperiment).toBeUndefined()

    world.creatures.push(createMockCreature({ diet: 'HERBIVORE' }))
    world.totalTime = EXPERIMENT_WINDOW
    tickExperiments(world)

    expect(world.scratchpad.experiment).toBeUndefined()
    expect(world.scratchpad.lastExperiment).toMatchObject({
      id: 'extra-plants', baseline: 1, result: 2, observed: 'UP', correct: true,
    })
  })

  it('marks a wrong prediction honestly', () => {
    startExperiment(world, 'drought')
    world.totalTime = EXPERIMENT_WINDOW

    tickExperiments(world)

    // No plants at all: the count did not fall, so the prediction was wrong.
    expect(world.scratchpad.lastExperiment).toMatchObject({ observed: 'UP', correct: false })
  })
})
