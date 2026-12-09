import type { WorldState } from '../../types'
import { pushJournal } from '../journal'

const CHECK_INTERVAL_SEC = 1

/**
 * JournalSystem - 1 Hz macro checks that no other system owns:
 * population extinctions and weather changes.
 *
 * Runs every frame but does O(n) work only once per second.
 */
export class JournalSystem {
  static update(world: WorldState, dtSec: number): void {
    world.scratchpad.journalTimer = (world.scratchpad.journalTimer ?? 0) + dtSec
    if (world.scratchpad.journalTimer < CHECK_INTERVAL_SEC) return
    world.scratchpad.journalTimer = 0

    let herbivore = 0
    let carnivore = 0
    let omnivore = 0
    for (const creature of world.creatures) {
      if (creature.health <= 0) continue
      if (creature.diet === 'CARNIVORE') carnivore++
      else if (creature.diet === 'OMNIVORE') omnivore++
      else herbivore++
    }

    const last = world.scratchpad.lastDietCounts
    if (last) {
      if (last.herbivore > 0 && herbivore === 0) pushExtinction(world, 'herbivore')
      if (last.carnivore > 0 && carnivore === 0) pushExtinction(world, 'carnivore')
      if (last.omnivore > 0 && omnivore === 0) pushExtinction(world, 'omnivore')
    }
    world.scratchpad.lastDietCounts = { herbivore, carnivore, omnivore }

    const lastWeather = world.scratchpad.lastWeather
    if (lastWeather && lastWeather !== world.weather) {
      pushJournal(world, {
        type: 'WEATHER',
        textKey: 'weather',
        data: { weather: world.weather.toLowerCase() },
      })
    }
    world.scratchpad.lastWeather = world.weather
  }
}

function pushExtinction(world: WorldState, diet: string): void {
  pushJournal(world, { type: 'EXTINCTION', textKey: 'extinction', data: { diet } })
}
