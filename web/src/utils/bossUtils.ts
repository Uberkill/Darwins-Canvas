import type { Creature, WorldState } from '../types'
import { BOSS_LEVEL } from '../constants'

/**
 * The strongest living boss in the world, or null.
 *
 * "Boss tier" is the same level threshold the renderer gives an aura and the
 * journal marks as a milestone. Ties on level go to the healthier creature, so
 * the HUD watches the one most likely to be the story.
 */
export function findBoss(world: Readonly<WorldState>): Creature | null {
  let boss: Creature | null = null
  for (const c of world.creatures) {
    if (c.health <= 0 || c.level < BOSS_LEVEL) continue
    if (
      !boss ||
      c.level > boss.level ||
      (c.level === boss.level && c.health / c.maxHealth > boss.health / boss.maxHealth)
    ) {
      boss = c
    }
  }
  return boss
}
