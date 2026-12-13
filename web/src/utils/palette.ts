import type { DietType } from '../types'

/**
 * palette.ts - the semantic colours, in a standard and a colour-blind-safe set.
 *
 * The standard diet colours are green / pink / purple; deuteranopia and
 * protanopia collapse the green and the pink into one muddy tone. The safe set
 * is blue / orange / violet, which stays distinguishable for the common forms
 * of colour blindness. Callers pass the player's setting, never read it here.
 */
export const DIET_COLORS: Record<DietType, string> = {
  HERBIVORE: '#00A67C',
  CARNIVORE: '#D84277',
  OMNIVORE: '#8E5BD0',
}

export const DIET_COLORS_SAFE: Record<DietType, string> = {
  HERBIVORE: '#36C5F0',
  CARNIVORE: '#FF8A65',
  OMNIVORE: '#B39DFF',
}

export function dietColor(diet: string, colorBlindSafe = false): string {
  const palette = colorBlindSafe ? DIET_COLORS_SAFE : DIET_COLORS
  return palette[diet as DietType] ?? '#4A3B32'
}
