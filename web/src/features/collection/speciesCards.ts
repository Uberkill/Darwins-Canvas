import type { CreatureSize, DietType, MovementType } from '../../types'

/**
 * speciesCards.ts - the 27 archetypes of the Darwinpedia, each tied to a real
 * idea from ecology. Pure data: the grid decides what the player has unlocked.
 */
export interface SpeciesCardData {
  key: string
  name: string
  title: string
  text: string
}

export const DIET_VALUES: DietType[] = ['HERBIVORE', 'CARNIVORE', 'OMNIVORE']
export const MOVEMENT_VALUES: MovementType[] = ['CRAWLER', 'HOPPER', 'PACER']
export const SIZE_VALUES: CreatureSize[] = ['SMALL', 'MEDIUM', 'LARGE']

const SIZE_WORD: Record<CreatureSize, string> = { SMALL: 'Lesser', MEDIUM: 'Common', LARGE: 'Greater' }
const MOVEMENT_WORD: Record<MovementType, string> = { CRAWLER: 'Creeping', HOPPER: 'Leaping', PACER: 'Sprinting' }
const DIET_WORD: Record<DietType, string> = { HERBIVORE: 'Grazer', CARNIVORE: 'Hunter', OMNIVORE: 'Scavenger' }

export function speciesKey(diet: DietType, movement: MovementType, size: CreatureSize): string {
  return `${diet}|${movement}|${size}`
}

const PARALLELS: Record<string, { title: string; text: string }> = {
  'HERBIVORE|CRAWLER|SMALL': {
    title: 'r-Selected Survivor',
    text: 'Tiny, fast-breeding herbivores like mice bet on numbers: many cheap offspring instead of a few well-defended ones.',
  },
  'HERBIVORE|CRAWLER|MEDIUM': {
    title: 'Carrying Capacity',
    text: 'A stable grazer population sits at the land\'s carrying capacity (K), where food regrows exactly as fast as it is eaten.',
  },
  'HERBIVORE|CRAWLER|LARGE': {
    title: 'Cope\'s Rule',
    text: 'Lineages that evolve larger bodies - elephants, sauropods - gain defence and digestive range, until the food runs out.',
  },
  'HERBIVORE|HOPPER|SMALL': {
    title: 'Island Dwarfism',
    text: 'Isolation shrinks big animals: pygmy elephants and dwarf mammoths evolved from larger mainland ancestors.',
  },
  'HERBIVORE|HOPPER|MEDIUM': {
    title: 'Saltation',
    text: 'Kangaroo rats and jerboas hop on two legs to cross open ground fast while staying ready to bolt.',
  },
  'HERBIVORE|HOPPER|LARGE': {
    title: 'Predator Satiation',
    text: 'Huge herds reproduce in sync so predators cannot possibly eat everyone - the cicada trick, scaled up.',
  },
  'HERBIVORE|PACER|SMALL': {
    title: 'Fecundity Trade-off',
    text: 'Fast, flimsy animals like shrews trade lifespan for a furious metabolism - they must eat almost constantly.',
  },
  'HERBIVORE|PACER|MEDIUM': {
    title: 'Browsing vs Grazing',
    text: 'Grazers crop grass low while browsers strip leaves from shrubs: two strategies sharing one habitat.',
  },
  'HERBIVORE|PACER|LARGE': {
    title: 'Bergmann\'s Rule',
    text: 'Populations in cold places trend larger: a bigger volume holds heat better than a bigger surface loses it.',
  },

  'CARNIVORE|CRAWLER|SMALL': {
    title: 'Mesopredator Release',
    text: 'When top predators vanish, smaller hunters like foxes boom - and can wreck the prey below them.',
  },
  'CARNIVORE|CRAWLER|MEDIUM': {
    title: 'Ambush Predation',
    text: 'Low-slung sit-and-wait hunters - cats, trap-door spiders - trade stamina for one explosive strike.',
  },
  'CARNIVORE|CRAWLER|LARGE': {
    title: 'Apex Predator',
    text: 'Top hunters like lions and orcas are few and need vast ranges; their scarcity is what keeps the web standing.',
  },
  'CARNIVORE|HOPPER|SMALL': {
    title: 'Pounce Hunting',
    text: 'Fleas and jumping spiders close distance by leaping, turning stored elastic energy into surprise.',
  },
  'CARNIVORE|HOPPER|MEDIUM': {
    title: 'Keystone Predator',
    text: 'Remove the sea otter and kelp forests become urchin barrens - one hunter can hold an ecosystem\'s shape.',
  },
  'CARNIVORE|HOPPER|LARGE': {
    title: 'Trophic Cascade',
    text: 'When wolves returned to Yellowstone, elk changed how they browsed and the rivers changed shape.',
  },
  'CARNIVORE|PACER|SMALL': {
    title: 'Pursuit Predation',
    text: 'Dogs and cheetahs win by endurance or sprint rather than ambush - a completely different metabolism.',
  },
  'CARNIVORE|PACER|MEDIUM': {
    title: 'Red Queen Arms Race',
    text: 'Pursuer and pursued evolve against each other forever: faster hunters breed faster prey, which breeds faster hunters.',
  },
  'CARNIVORE|PACER|LARGE': {
    title: 'Hypercarnivore Specialisation',
    text: 'Diets narrowed to meat alone - tigers, eagles - sharpen hunting but leave nothing to fall back on when prey crash.',
  },

  'OMNIVORE|CRAWLER|SMALL': {
    title: 'Invasive Generalist',
    text: 'Rats, ants and cockroaches thrive everywhere because they eat anything and hide in anything - the invasive profile.',
  },
  'OMNIVORE|CRAWLER|MEDIUM': {
    title: 'Generalist Advantage',
    text: 'Raccoons and crows switch from fruit to carrion to garbage, which is exactly why they survive cities.',
  },
  'OMNIVORE|CRAWLER|LARGE': {
    title: 'Niche Partitioning',
    text: 'Big omnivores like bears stay flexible by dominating a resource for a season, then moving on.',
  },
  'OMNIVORE|HOPPER|SMALL': {
    title: 'Diet Breadth',
    text: 'A wide menu buffers against famine: the more things you can eat, the fewer bad days kill you.',
  },
  'OMNIVORE|HOPPER|MEDIUM': {
    title: 'Optimal Foraging',
    text: 'Animals choose food by payoff - the most calories for the least effort - not by taste.',
  },
  'OMNIVORE|HOPPER|LARGE': {
    title: 'Kleiber\'s Law',
    text: 'Metabolism scales with mass to the three-quarter power: big animals burn less per kilo and live slower.',
  },
  'OMNIVORE|PACER|SMALL': {
    title: 'Seed Dispersal',
    text: 'Many plants evolved fruit to recruit fast small animals as couriers - the ecosystem pays them in sugar.',
  },
  'OMNIVORE|PACER|MEDIUM': {
    title: 'The Ten Percent Rule',
    text: 'Only about a tenth of energy passes from one trophic level to the next, so food chains stay short.',
  },
  'OMNIVORE|PACER|LARGE': {
    title: 'Island Gigantism',
    text: 'Islands without large predators let small ancestors grow: the dodo and the Komodo dragon both overshot on arrival.',
  },
}

export const SPECIES_CARDS: SpeciesCardData[] = DIET_VALUES.flatMap((diet) =>
  MOVEMENT_VALUES.flatMap((movement) =>
    SIZE_VALUES.map((size) => {
      const key = speciesKey(diet, movement, size)
      const parallel = PARALLELS[key]
      return {
        key,
        name: `${SIZE_WORD[size]} ${MOVEMENT_WORD[movement]} ${DIET_WORD[diet]}`,
        title: parallel?.title ?? 'Undiscovered',
        text: parallel?.text ?? '',
      }
    }),
  ),
)
