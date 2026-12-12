import { describe, expect, it } from 'vitest'
import {
  DIET_VALUES, MOVEMENT_VALUES, SIZE_VALUES, SPECIES_CARDS, speciesKey,
} from './speciesCards'

describe('speciesCards', () => {
  it('covers every archetype exactly once', () => {
    const expected = new Set(
      DIET_VALUES.flatMap((diet) =>
        MOVEMENT_VALUES.flatMap((movement) =>
          SIZE_VALUES.map((size) => speciesKey(diet, movement, size)))),
    )

    expect(SPECIES_CARDS).toHaveLength(27)
    expect(new Set(SPECIES_CARDS.map((card) => card.key))).toEqual(expected)
  })

  it('gives every archetype a name, a parallel and an explanation', () => {
    for (const card of SPECIES_CARDS) {
      expect(card.name.length).toBeGreaterThan(0)
      expect(card.title).not.toBe('Undiscovered')
      expect(card.text.length).toBeGreaterThan(40)
    }
  })
})
