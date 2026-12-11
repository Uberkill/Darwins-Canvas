/** Cosmetic unlocks bought with Research Points. Never affects the sandbox. */
export interface UnlockableColor {
  id: string
  name: string
  hex: string
  cost: number
}

export const UNLOCKABLE_COLORS: UnlockableColor[] = [
  { id: 'color-coral', name: 'Coral', hex: '#FF8A65', cost: 50 },
  { id: 'color-teal', name: 'Teal', hex: '#14B8A6', cost: 50 },
  { id: 'color-gold', name: 'Gold', hex: '#E0A800', cost: 75 },
  { id: 'color-lavender', name: 'Lavender', hex: '#B39DFF', cost: 75 },
]

export const SCENARIO_WIN_REWARD = 100
/** One-time reward for witnessing a boss creature fall. */
export const BOSS_DEFEAT_REWARD = 40
