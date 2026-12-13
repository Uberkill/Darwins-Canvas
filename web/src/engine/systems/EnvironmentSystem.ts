import type { WorldState } from '../../types';
import {
  DAY_NIGHT_CYCLE_DURATION,
  WEATHER_CYCLE_DURATION,
  NIGHT_SIGHT_PENALTY
} from '../../constants';

export class EnvironmentSystem {
  /**
   * Updates the macro environment (Time of day, Weather, Sight Penalty).
   * Returns the calculated globalSightPenalty to be passed to physics systems.
   */
  static update(world: WorldState, dt: number): number {
    world.timeOfDay = (world.timeOfDay + dt / DAY_NIGHT_CYCLE_DURATION) % 1.0;

    // A god-brought rain overrides the deterministic cycle until it ends.
    if (world.scratchpad.rainUntil !== undefined) {
      if (world.totalTime < world.scratchpad.rainUntil) {
        world.weather = 'RAIN';
        return getSightPenalty(world.timeOfDay);
      }
      world.scratchpad.rainUntil = undefined;
    }

    const weatherPhase = (world.totalTime % (WEATHER_CYCLE_DURATION * 2)) / WEATHER_CYCLE_DURATION;
    if (weatherPhase < 1.0) {
      world.weather = 'CLEAR';
    } else if (weatherPhase < 1.5) {
      world.weather = 'RAIN';
    } else {
      world.weather = 'DROUGHT';
    }

    return getSightPenalty(world.timeOfDay);
  }
}

/**
 * Sight multiplier for a given time of day.
 * 1.0 = full daylight, down to 0.6 in the middle of the night.
 */
export function getSightPenalty(timeOfDay: number): number {
  let globalSightPenalty = 1.0;
  if (timeOfDay > 0.6 && timeOfDay < 0.9) {
    globalSightPenalty = 1.0 - NIGHT_SIGHT_PENALTY;
  } else if (timeOfDay >= 0.5 && timeOfDay <= 0.6) {
    const t = (timeOfDay - 0.5) / 0.1;
    globalSightPenalty = 1.0 - (NIGHT_SIGHT_PENALTY * t);
  } else if (timeOfDay >= 0.9 && timeOfDay <= 1.0) {
    const t = (timeOfDay - 0.9) / 0.1;
    globalSightPenalty = (1.0 - NIGHT_SIGHT_PENALTY) + (NIGHT_SIGHT_PENALTY * t);
  }
  return globalSightPenalty;
}

/**
 * Single shared definition of "night" for AI, life systems and rendering:
 * night begins when sight is meaningfully reduced.
 */
export function isNightTime(timeOfDay: number): boolean {
  return getSightPenalty(timeOfDay) < 0.9;
}
