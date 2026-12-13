import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  answerLesson, endLesson, lessonById, lessonComplete, lessonSeed, lessonSummary, startLesson, tickLesson,
} from './lessons'
import { EXPERIMENT_WINDOW, tickExperiments } from './experiments'
import { random, resetRandom, setRandomFn } from './random'
import { createMockCreature, createMockWorld } from '../test/factories'
import type { WorldState } from '../types'

describe('lessons', () => {
  let world: WorldState

  beforeEach(() => {
    world = createMockWorld()
    world.creatures = [
      createMockCreature({ diet: 'HERBIVORE', id: 'h1' }),
      createMockCreature({ diet: 'CARNIVORE', id: 'c1' }),
    ]
    world.plants = []
    world.scratchpad.experiment = undefined
    world.scratchpad.lastExperiment = undefined
    world.scratchpad.lesson = undefined
  })

  afterEach(() => {
    endLesson(world)
    resetRandom()
  })

  it('starts a lesson at the first step', () => {
    expect(startLesson(world, 'predator-prey')).toBe(true)
    expect(world.scratchpad.lesson).toEqual({ id: 'predator-prey', step: 0, results: [] })
    expect(startLesson(world, 'nope')).toBe(false)
  })

  it('records the player prediction and runs the step experiment', () => {
    startLesson(world, 'predator-prey')
    const steps = lessonById('predator-prey')!.steps

    expect(answerLesson(world, 'UP')).toBe(true)
    expect(world.scratchpad.experiment).toMatchObject({ id: steps[0].experimentId, predicted: 'UP' })
    expect(answerLesson(world, 'DOWN')).toBe(false) // already running
  })

  it('banks each finished step and completes the lesson', () => {
    startLesson(world, 'predator-prey')
    const steps = lessonById('predator-prey')!.steps

    answerLesson(world, 'UP')
    world.totalTime = EXPERIMENT_WINDOW
    tickExperiments(world)
    tickLesson(world)
    expect(world.scratchpad.lesson!.step).toBe(1)
    expect(world.scratchpad.lesson!.results).toHaveLength(1)

    for (let index = 1; index < steps.length; index++) {
      answerLesson(world, 'UP')
      world.scratchpad.experiment = undefined
      world.scratchpad.lastExperiment = {
        id: steps[index].experimentId, title: 'x', baseline: 1, result: 2,
        predicted: 'UP', observed: 'UP', correct: true,
      }
      tickLesson(world)
    }

    expect(lessonComplete(world)).toBe(true)
    const summary = lessonSummary(world)
    expect(summary).toContain("Lesson: Predators & Prey")
    expect(summary).toContain('Score:')
    expect(summary).toContain(`World seed: ${lessonSeed('predator-prey')}`)
    expect(summary).toContain(steps[0].question)
  })

  it('seeds the session for the class and restores the previous generator', () => {
    setRandomFn(() => 0.42)
    startLesson(world, 'predator-prey')
    const draws = [random(), random(), random()]

    endLesson(world)
    expect(random()).toBe(0.42)

    startLesson(world, 'predator-prey')
    expect([random(), random(), random()]).toEqual(draws)
  })

  it('ignores an unrelated experiment and ends on request', () => {
    startLesson(world, 'predator-prey')
    world.scratchpad.lastExperiment = {
      id: 'drought', title: 'x', baseline: 1, result: 2, predicted: 'UP', observed: 'UP', correct: true,
    }
    tickLesson(world)
    expect(world.scratchpad.lesson!.step).toBe(0)

    endLesson(world)
    expect(world.scratchpad.lesson).toBeUndefined()
    expect(lessonSummary(world)).toBe('')
  })
})
