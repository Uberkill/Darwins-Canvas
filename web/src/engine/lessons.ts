import type { ExperimentOutcome, WorldState } from '../types'
import { startExperiment } from './experiments'
import type { ExperimentDirection } from './experiments'
import { currentRandomFn, hashSeed, seedSession, setRandomFn } from './random'

/**
 * lessons.ts - a guided worksheet over the experiment engine.
 *
 * A lesson is an ordered set of experiment steps. The player predicts before
 * each run; the results are collected into the running lesson and end in a
 * shareable text summary. Everything lives in the scratchpad: no save schema.
 */
export interface LessonStep {
  experimentId: string
  question: string
}

export interface Lesson {
  id: string
  title: string
  intro: string
  steps: LessonStep[]
}

export const LESSONS: Lesson[] = [
  {
    id: 'predator-prey',
    title: 'Predators & Prey',
    intro: 'Predict three outcomes, then let the terrarium answer.',
    steps: [
      { experimentId: 'no-carnivores', question: 'If the hunters vanish, will herbivores rise?' },
      { experimentId: 'extra-plants', question: 'If food blooms, will herbivores rise?' },
      { experimentId: 'drought', question: 'If a drought strikes, will plants fall?' },
    ],
  },
]

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id)
}

/**
 * The seed a lesson's session runs on: derived from its id, so every student
 * gets the same random draws. Printed in the summary for the class.
 */
export function lessonSeed(id: string): number {
  return hashSeed(`lesson:${id}`)
}

/** The generator in use before the lesson seeded the session, if any. */
let randomBeforeLesson: (() => number) | null = null

export function startLesson(world: WorldState, id: string): boolean {
  if (!lessonById(id)) return false
  world.scratchpad.experiment = undefined
  world.scratchpad.lastExperiment = undefined
  world.scratchpad.lesson = { id, step: 0, results: [] }
  // Same draws for the whole class; the previous generator is restored on end.
  if (!randomBeforeLesson) randomBeforeLesson = currentRandomFn()
  seedSession(lessonSeed(id))
  return true
}

export function endLesson(world: WorldState): void {
  world.scratchpad.lesson = undefined
  if (randomBeforeLesson) {
    setRandomFn(randomBeforeLesson)
    randomBeforeLesson = null
  }
}

export function lessonStep(world: WorldState): LessonStep | undefined {
  const lesson = world.scratchpad.lesson
  if (!lesson) return undefined
  return lessonById(lesson.id)?.steps[lesson.step]
}

/** Records the player's prediction and starts that step's experiment. */
export function answerLesson(world: WorldState, predicted: ExperimentDirection): boolean {
  const lesson = world.scratchpad.lesson
  if (!lesson || world.scratchpad.experiment) return false
  const step = lessonStep(world)
  if (!step) return false
  return startExperiment(world, step.experimentId, predicted)
}

export function lessonComplete(world: WorldState): boolean {
  const lesson = world.scratchpad.lesson
  if (!lesson) return false
  return lesson.step >= (lessonById(lesson.id)?.steps.length ?? 0)
}

/** Once per second, after experiments tick: bank a finished step and advance. */
export function tickLesson(world: WorldState): void {
  const lesson = world.scratchpad.lesson
  if (!lesson || world.scratchpad.experiment) return
  const last = world.scratchpad.lastExperiment
  if (!last) return
  const step = lessonStep(world)
  if (!step || step.experimentId !== last.id) return
  if (lesson.results.length !== lesson.step) return
  lesson.results = [...lesson.results, last]
  lesson.step += 1
}

/** Plain-text result summary for the teacher's clipboard. */
export function lessonSummary(world: WorldState): string {
  const lesson = world.scratchpad.lesson
  const definition = lesson ? lessonById(lesson.id) : undefined
  if (!lesson || !definition) return ''

  const correct = lesson.results.filter((result: ExperimentOutcome) => result.correct).length
  const lines = [
    `Darwin's Canvas - Lesson: ${definition.title}`,
    `Score: ${correct}/${lesson.results.length} predictions right`,
    `World seed: ${lessonSeed(lesson.id)} - the same draws for every student`,
  ]
  for (const [index, result] of lesson.results.entries()) {
    const question = definition.steps[index]?.question ?? result.title
    lines.push(
      `${index + 1}. ${question} You said ${result.predicted === 'UP' ? 'rise' : 'fall'}; ` +
      `observed ${result.observed === 'UP' ? 'rise' : 'fall'} (${result.baseline} to ${result.result}).`,
    )
  }
  return lines.join('\n')
}
