import type { ExperimentOutcome, WorldState } from '../types'
import { killCreature, nextPlantId, spawnPlant } from './entityManager'
import { random } from './random'

/**
 * experiments.ts - the scientific method as a game verb.
 *
 * The player picks a hypothesis, the game applies exactly one treatment and
 * measures a number before and after a fixed window. The verdict compares the
 * observed direction with the predicted one - right or wrong, the player
 * learns what the simulation actually did.
 */
export type ExperimentDirection = 'UP' | 'DOWN'

export interface ExperimentDef {
  id: string
  title: string
  hypothesis: string
  treatment: string
  predicted: ExperimentDirection
  apply: (world: WorldState) => void
  measure: (world: WorldState) => number
}

export const EXPERIMENT_WINDOW = 60

const countDiet = (world: WorldState, diet: 'HERBIVORE' | 'CARNIVORE' | 'OMNIVORE'): number =>
  world.creatures.filter((creature) => creature.diet === diet && creature.health > 0).length

const countPlants = (world: WorldState): number =>
  world.plants.filter((plant) => plant.type !== 'MEAT').length

function scatterPlant(world: WorldState): void {
  spawnPlant(world, {
    id: nextPlantId(),
    type: 'PLANT',
    x: 40 + random() * Math.max(1, world.worldWidth - 80),
    y: 40 + random() * Math.max(1, world.worldHeight - 80),
    growthStage: 1,
    wobblePhase: random() * Math.PI * 2,
  })
}

export const EXPERIMENTS: ExperimentDef[] = [
  {
    id: 'no-carnivores',
    title: 'Remove the hunters',
    hypothesis: 'Without carnivores, herbivores will boom.',
    treatment: 'Every carnivore is removed.',
    predicted: 'UP',
    apply: (world) => {
      for (const creature of world.creatures) {
        if (creature.diet === 'CARNIVORE') killCreature(world, creature.id)
      }
    },
    measure: (world) => countDiet(world, 'HERBIVORE'),
  },
  {
    id: 'extra-plants',
    title: 'Double the food',
    hypothesis: 'More plants will mean more herbivores.',
    treatment: 'A bloom of 24 plants is planted.',
    predicted: 'UP',
    apply: (world) => {
      for (let i = 0; i < 24; i++) scatterPlant(world)
    },
    measure: (world) => countDiet(world, 'HERBIVORE'),
  },
  {
    id: 'drought',
    title: 'Call a drought',
    hypothesis: 'A drought will thin the plant life.',
    treatment: 'The weather turns to drought.',
    predicted: 'DOWN',
    apply: (world) => {
      world.weather = 'DROUGHT'
    },
    measure: countPlants,
  },
]

export function experimentById(id: string): ExperimentDef | undefined {
  return EXPERIMENTS.find((experiment) => experiment.id === id)
}

export function startExperiment(
  world: WorldState,
  id: string,
  predicted?: ExperimentDirection,
): boolean {
  if (world.scratchpad.experiment) return false
  const experiment = experimentById(id)
  if (!experiment) return false
  experiment.apply(world)
  world.scratchpad.experiment = {
    id,
    startedAt: world.totalTime,
    baseline: experiment.measure(world),
    predicted: predicted ?? experiment.predicted,
  }
  world.scratchpad.lastExperiment = undefined
  return true
}

/** Closes the running experiment once its window has elapsed. */
export function tickExperiments(world: WorldState): void {
  const running = world.scratchpad.experiment
  if (!running) return
  if (world.totalTime - running.startedAt < EXPERIMENT_WINDOW) return

  world.scratchpad.experiment = undefined
  const experiment = experimentById(running.id)
  if (!experiment) return

  const result = experiment.measure(world)
  const observed: ExperimentDirection = result >= running.baseline ? 'UP' : 'DOWN'
  const outcome: ExperimentOutcome = {
    id: experiment.id,
    title: experiment.title,
    baseline: running.baseline,
    result,
    predicted: running.predicted,
    observed,
    correct: observed === running.predicted,
  }
  world.scratchpad.lastExperiment = outcome
}
