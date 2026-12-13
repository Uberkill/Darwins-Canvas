import type { Creature, CreatureSize, DietType, MovementType, WorldState } from '../types'
import { buildCreature } from './creatureFactory'
import { spawnCreature, spawnPlant, nextPlantId } from './entityManager'
import { findLandSpawnPoint } from './spawnPoint'
import { random } from './random'
import { createClan } from './clans'

/**
 * starterWorld.ts - the first thirty seconds.
 *
 * A brand-new sandbox used to open completely empty, so the game's promise
 * (draw creatures, watch them live) was not visible until the player had
 * finished a dense creation flow. Seeding a small living cast makes the world
 * alive the moment onboarding closes; the player's own creatures are the
 * second act, not the first.
 */
export const STARTER_COLORS: Record<DietType, string> = {
  HERBIVORE: '#00A67C',
  CARNIVORE: '#D84277',
  OMNIVORE: '#8E5BD0',
}

export const STARTER_NAMES: Record<DietType, string> = {
  HERBIVORE: 'Grazer',
  CARNIVORE: 'Hunter',
  OMNIVORE: 'Scavenger',
}

/**
 * Placeholder body for creatures that were not drawn by the player.
 *
 * The SVG is percent-encoded on purpose: a raw '#' in the fill colour starts a
 * URL fragment, so the browser received a truncated document and rendered
 * nothing (broken image in the inspector, fallback shape in the terrarium).
 */
export function placeholderDrawing(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="${color}"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function starterDrawing(diet: DietType): string {
  return placeholderDrawing(STARTER_COLORS[diet])
}

export interface StarterSpec {
  diet: DietType
  size?: CreatureSize
  movement?: MovementType
  name?: string
  /** Pre-assigned culture; without one the spawn founds or joins a clan. */
  clanId?: string
}

/** Builds one placeholder creature and drops it on land. */
export function createStarterCreature(world: WorldState, spec: StarterSpec): Creature {
  const creature = buildCreature({
    name: spec.name ?? STARTER_NAMES[spec.diet],
    diet: spec.diet,
    size: spec.size ?? 'MEDIUM',
    movement: spec.movement ?? 'CRAWLER',
    drawingData: starterDrawing(spec.diet),
    decals: [],
  }, world.worldWidth, world.worldHeight)

  if (spec.clanId) creature.clanId = spec.clanId

  const point = findLandSpawnPoint(world)
  creature.x = point.x
  creature.y = point.y

  spawnCreature(world, creature)
  return creature
}

const STARTER_CAST: StarterSpec[] = [
  { diet: 'HERBIVORE', size: 'SMALL', movement: 'HOPPER', name: 'Pip' },
  { diet: 'HERBIVORE', size: 'MEDIUM', movement: 'CRAWLER', name: 'Munch' },
  { diet: 'OMNIVORE', size: 'MEDIUM', movement: 'PACER', name: 'Scrap' },
  { diet: 'OMNIVORE', size: 'LARGE', movement: 'CRAWLER', name: 'Gobble' },
  { diet: 'CARNIVORE', size: 'MEDIUM', movement: 'PACER', name: 'Fang' },
]

const STARTER_PLANTS = 24
/** Rock patches give a fresh sandbox a stone source for its settlements. */
const STARTER_ROCK_PATCHES = 5
const STARTER_ROCK_CELLS = 10

function seedRock(world: WorldState): void {
  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight
  if (!terrain || !tw || !th) return

  for (let patch = 0; patch < STARTER_ROCK_PATCHES; patch++) {
    const cx = Math.floor(random() * tw)
    const cy = Math.floor(random() * th)
    for (let i = 0; i < STARTER_ROCK_CELLS; i++) {
      const x = Math.max(0, Math.min(tw - 1, cx + Math.floor(random() * 5) - 2))
      const y = Math.max(0, Math.min(th - 1, cy + Math.floor(random() * 5) - 2))
      if (terrain[y * tw + x] === 0) continue // never pave over water
      terrain[y * tw + x] = 3
    }
  }
  world.flags.terrainChanged = true
}

/** One extra cast member, granted by the Pack Bond research node. */
const EXTRA_STARTER: StarterSpec = { diet: 'HERBIVORE', size: 'MEDIUM', movement: 'HOPPER', name: 'Fern' }

export interface StarterWorldOptions {
  /** Extra plants, from research. */
  extraPlants?: number
  /** Add one more creature to the founding cast, from research. */
  extraCreature?: boolean
}

/** Populates a fresh world with a small, diverse living cast and food. */
export function seedStarterWorld(world: WorldState, options: StarterWorldOptions = {}): void {
  // Three founding cultures, one per diet, so the first world already reads as
  // a society rather than a bag of identical creatures.
  const clans: Record<DietType, string> = {
    HERBIVORE: createClan(world).id,
    OMNIVORE: createClan(world).id,
    CARNIVORE: createClan(world).id,
  }
  for (const spec of STARTER_CAST) {
    createStarterCreature(world, { ...spec, clanId: clans[spec.diet] })
  }
  if (options.extraCreature) {
    createStarterCreature(world, { ...EXTRA_STARTER, clanId: clans.HERBIVORE })
  }

  seedRock(world)

  const plants = STARTER_PLANTS + (options.extraPlants ?? 0)
  for (let i = 0; i < plants; i++) {
    spawnPlant(world, {
      id: nextPlantId(),
      type: 'PLANT',
      x: 40 + random() * Math.max(1, world.worldWidth - 80),
      y: 40 + random() * Math.max(1, world.worldHeight - 80),
      growthStage: 1,
      wobblePhase: random() * Math.PI * 2,
    })
  }
}
