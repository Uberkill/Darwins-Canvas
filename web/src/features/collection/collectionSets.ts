import type { CollectionMeta } from './collectionDB'

/**
 * collectionSets.ts - derived completion goals for the Darwinpedia.
 *
 * Nothing is stored: sets are computed from the collected metadata, so they
 * can never drift from the catalog.
 */
export interface SetProgress {
  id: string
  label: string
  owned: number
  total: number
  complete: boolean
}

export interface CollectionSets {
  diet: SetProgress
  movement: SetProgress
  size: SetProgress
  species: SetProgress
}

const DIET_VALUES: CollectionMeta['diet'][] = ['HERBIVORE', 'CARNIVORE', 'OMNIVORE']
const MOVEMENT_VALUES: CollectionMeta['movement'][] = ['CRAWLER', 'HOPPER', 'PACER']
const SIZE_VALUES: CollectionMeta['size'][] = ['SMALL', 'MEDIUM', 'LARGE']

const SPECIES_TOTAL = DIET_VALUES.length * MOVEMENT_VALUES.length * SIZE_VALUES.length

function progress(id: string, label: string, owned: number, total: number): SetProgress {
  return { id, label, owned, total, complete: owned === total }
}

export function computeCollectionSets(metadata: CollectionMeta[]): CollectionSets {
  const diet = DIET_VALUES.filter((value) => metadata.some((m) => m.diet === value)).length
  const movement = MOVEMENT_VALUES.filter((value) => metadata.some((m) => m.movement === value)).length
  const size = SIZE_VALUES.filter((value) => metadata.some((m) => m.size === value)).length

  const species = new Set(
    metadata.map((m) => `${m.diet}|${m.movement}|${m.size}`),
  ).size

  return {
    diet: progress('diet', 'Diets', diet, DIET_VALUES.length),
    movement: progress('movement', 'Moves', movement, MOVEMENT_VALUES.length),
    size: progress('size', 'Sizes', size, SIZE_VALUES.length),
    species: progress('species', 'Species', species, SPECIES_TOTAL),
  }
}
