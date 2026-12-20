import type { ClanStockpile, Creature, CreatureSize, Plant, Structure, StructureType, WorldState, WorkOrder } from '../types'
import { killPlant, killStructure, nextPlantId, spawnPlant, spawnStructure } from './entityManager'
import { pushJournal } from './journal'
import { random } from './random'
import { TERRAIN_CELL_SIZE } from './worldRef'
import { getPlantCap } from '../constants'
import { creditDevotion, FEAR_PER_SMITE, spendDevotion } from './devotion'
import { adjustRelation, RELATION_RAID } from './relations'
import { hasPower } from './powers'
import { clanStockpile } from './clans'
import { buildSpeedMultiplier, grantSkill, skillLevel, SKILL_XP, yieldBonus } from './skills'
import type { WorkSkill } from './skills'

/**
 * settlements.ts - creatures that work together on a home.
 *
 * A clan builds its settlement one structure at a time, in a fixed order.
 * Workers gather wood by harvesting plants (a real ecological trade-off: food
 * becomes building material), haul it to the site, and build. Finished
 * structures then do something every second: nests anchor births, farms grow
 * food, huts shelter and feed nearby members, granaries buffer a famine.
 * Work orders are transient scratchpad data, never saved.
 */
export interface StructureDef {
  name: string
  maxHealth: number
  woodCost: number
  stoneCost: number
  buildTime: number
}

export const STRUCTURE_DEFS: Record<StructureType, StructureDef> = {
  NEST: { name: 'Nest', maxHealth: 120, woodCost: 4, stoneCost: 0, buildTime: 8 },
  FARM: { name: 'Farm', maxHealth: 80, woodCost: 6, stoneCost: 0, buildTime: 10 },
  MINE: { name: 'Mine', maxHealth: 90, woodCost: 6, stoneCost: 0, buildTime: 12 },
  HUT: { name: 'Hut', maxHealth: 100, woodCost: 6, stoneCost: 3, buildTime: 12 },
  GRANARY: { name: 'Granary', maxHealth: 100, woodCost: 8, stoneCost: 4, buildTime: 14 },
  WALL: { name: 'Wall', maxHealth: 300, woodCost: 10, stoneCost: 8, buildTime: 20 },
  SHRINE: { name: 'Shrine', maxHealth: 120, woodCost: 8, stoneCost: 6, buildTime: 16 },
}

/** What a clan builds next, once the previous structure is finished. */
export const BUILD_ORDER: StructureType[] = ['NEST', 'FARM', 'MINE', 'HUT', 'GRANARY', 'WALL', 'SHRINE']

export const GATHER_TIME = 0.5
export const HAUL_TIME = 0.4
export const WORK_REACH = 34
export const MAX_WORKERS_PER_CLAN = 3
/** Extra workers per finished structure, capped so a city stays readable. */
export const MAX_WORKERS_CAP = 8
export const WORK_MIN_HUNGER = 35
export const MAX_STRUCTURES = 240

/**
 * How many units one trip can move. This is why size matters off the
 * battlefield: a LARGE builder hauls a whole nest's worth of lumber in one walk.
 */
export const CARRY_CAPACITY: Record<CreatureSize, number> = { SMALL: 1, MEDIUM: 3, LARGE: 8 }

export function carryCapacity(creature: Creature): number {
  return CARRY_CAPACITY[creature.size] ?? 1
}

/** A mature plant is worth more lumber than a sprout. */
export function plantWoodYield(plant: Plant): number {
  return 1 + Math.floor(plant.growthStage)
}

export const FARM_INTERVAL = 6
export const FARM_RADIUS = 140
/** Most members one building counts as tending it. */
export const MAX_TENDERS = 3
export const HUT_RADIUS = 150
export const HUT_HUNGER_PER_SECOND = 0.6
export const GRANARY_RADIUS = 200
export const GRANARY_INTERVAL = 5
export const GRANARY_MEAL = 25
export const GRANARY_HUNGER_THRESHOLD = 25
export const MINE_INTERVAL = 8
export const MINE_RADIUS = 320
/** Yields per rock cell: a carved cell still feeds several structures. */
export const STONE_PER_ROCK_CELL = 3

/** A finished wall shelters its clan within this radius; blows land softer. */
export const WALL_RADIUS = 170
export const WALL_DAMAGE_MULTIPLIER = 0.5

/** Predators near a structure chew it; a wall's shelter blocks the raid. */
export const RAID_RADIUS = 70
export const RAID_DAMAGE_PER_RAIDER = 2
export const STRUCTURE_REGEN = 1

export const SHRINE_INTERVAL = 10
export const SHRINE_RADIUS = 220
export const SHRINE_FAITH = 2
export const SHRINE_HEAL = 8
/** Devotion is capped and every 20 points add one faith to a shrine's offering. */
export const DEVOTION_MAX = 100
export const DEVOTION_PER_FAITH = 20
export const DEVOTION_SHRINE = 0.5
export const DEVOTION_OFFERING = 2
export const DEVOTION_HEAL = 2
export const DEVOTION_BLESSING = 10
export const DEVOTION_SMITE = -12

/** Faith the player's kindness earns a clan; every shrine amplifies it. */
export const HEAL_FAITH = 3
export const SHRINE_FAITH_BONUS = 1
/** What a clan must bank before the player can answer with a blessing. */
export const BLESSING_COST = 15
export const BLESSING_HEAL = 25
export const BLESSING_PLANTS = 3
export const BLESSING_RADIUS = 90

export function clanStructures(world: WorldState, clanId: string): Structure[] {
  return (world.structures ?? []).filter((structure) => structure.clanId === clanId)
}

/** The clan's finished nest, if any - the settlement's anchor and depot. */
export function clanNest(world: WorldState, clanId: string | undefined): Structure | undefined {
  if (!clanId) return undefined
  return (world.structures ?? []).find((structure) =>
    structure.clanId === clanId && structure.type === 'NEST' && structure.progress >= 1)
}

function stockKey(resource: 'WOOD' | 'STONE'): keyof ClanStockpile {
  return resource === 'WOOD' ? 'wood' : 'stone'
}

/** The next structure in the build order the clan has not started yet. */
export function nextStructureType(structures: Structure[]): StructureType | undefined {
  return BUILD_ORDER.find((type) => !structures.some((structure) => structure.type === type))
}

const TOWN: StructureType[] = ['NEST', 'FARM', 'MINE', 'HUT', 'GRANARY']
const CITY_STATE: StructureType[] = [...TOWN, 'WALL', 'SHRINE']

/** Derived settlement stage for the HUD: never stored, always truthful. */
export function settlementStage(structures: Structure[]): { level: number; label: string } {
  const built = new Set(structures.filter((structure) => structure.progress >= 1).map((structure) => structure.type))
  const hasAll = (types: StructureType[]) => types.every((type) => built.has(type))

  if (hasAll(CITY_STATE)) return { level: 5, label: 'City-state' }
  if (hasAll(TOWN)) return { level: 4, label: 'Town' }
  if (built.has('NEST') && built.has('FARM') && built.has('MINE')) {
    return { level: 3, label: 'Village' }
  }
  if (built.has('NEST') && built.has('FARM')) {
    return { level: 2, label: 'Settlement' }
  }
  if (built.has('NEST')) {
    return { level: 1, label: 'Camp' }
  }
  return { level: 0, label: 'Wanderers' }
}

/** Stages are sequential tiers: each one needs everything before it. */
const STAGE_LADDER: StructureType[][] = [
  ['NEST'],
  ['FARM'],
  ['MINE'],
  ['HUT', 'GRANARY'],
  ['WALL', 'SHRINE'],
]

/**
 * The building types the clan still needs for its next stage, in stage order.
 * Empty at City-state.
 */
export function nextStageNeeds(structures: Structure[]): StructureType[] {
  const built = new Set(structures.filter((structure) => structure.progress >= 1).map((structure) => structure.type))
  for (const tier of STAGE_LADDER) {
    const missing = tier.filter((type) => !built.has(type))
    if (missing.length > 0) return missing
  }
  return []
}

/** True when the point stands inside one of these finished walls. */
export function isInsideWall(walls: Structure[], x: number, y: number): boolean {
  return walls.some((wall) =>
    (wall.x - x) ** 2 + (wall.y - y) ** 2 <= WALL_RADIUS * WALL_RADIUS)
}

/**
 * Credits a clan for a kindness the player did one of its members. Shrines
 * amplify belief, so a devout clan gets more from the same miracle.
 */
export function creditFaith(world: WorldState, creature: Creature, amount = HEAL_FAITH): number {
  const clan = world.clans?.find((entry) => entry.id === creature.clanId)
  const shrines = clan
    ? clanStructures(world, clan.id).filter((structure) => structure.type === 'SHRINE' && structure.progress >= 1).length
    : 0
  const gained = amount + shrines * SHRINE_FAITH_BONUS
  creditDevotion(world, 'faith', gained)
  creditClanDevotion(world, creature.clanId, DEVOTION_HEAL)
  return gained
}

/** A smite earns fear and shakes the victim clan's devotion to the player. */
export function creditFear(world: WorldState, creature: Creature, amount = FEAR_PER_SMITE): number {
  creditDevotion(world, 'fear', amount)
  creditClanDevotion(world, creature.clanId, DEVOTION_SMITE)
  return amount
}

export function clampDevotion(value: number): number {
  return Math.max(0, Math.min(DEVOTION_MAX, value))
}

/** Moves one clan's devotion meter, clamped; no clan means no meter to move. */
export function creditClanDevotion(world: WorldState, clanId: string | undefined, amount: number): void {
  if (!clanId) return
  const clan = world.clans?.find((entry) => entry.id === clanId)
  if (!clan) return
  clan.devotion = clampDevotion((clan.devotion ?? 0) + amount)
}

/**
 * Answers a clan's devotion: spends banked faith to mend every member and to
 * seed food around the nest. Needs a finished nest as the ritual site.
 */
export function blessSettlement(world: WorldState, clanId: string): boolean {
  const clan = world.clans?.find((entry) => entry.id === clanId)
  const nest = clanNest(world, clanId)
  if (!clan || !nest) return false
  if (!spendDevotion(world, 'faith', BLESSING_COST)) return false
  creditClanDevotion(world, clanId, DEVOTION_BLESSING)

  const blessingHeal = BLESSING_HEAL * (hasPower(world, 'kind-hands') ? 1.5 : 1)
  for (const member of world.creatures) {
    if (member.clanId !== clanId) continue
    member.health = Math.min(member.maxHealth, member.health + blessingHeal)
  }

  const cap = getPlantCap(world.worldWidth, world.worldHeight)
  let living = world.plants.filter((plant) => plant.type !== 'MEAT').length
  for (let i = 0; i < BLESSING_PLANTS && living < cap; i++, living++) {
    const angle = (i / BLESSING_PLANTS) * Math.PI * 2
    spawnPlant(world, {
      id: nextPlantId(),
      type: 'PLANT',
      x: Math.max(20, Math.min(world.worldWidth - 20, nest.x + Math.cos(angle) * BLESSING_RADIUS)),
      y: Math.max(20, Math.min(world.worldHeight - 20, nest.y + Math.sin(angle) * BLESSING_RADIUS)),
      growthStage: 1,
      wobblePhase: angle,
    })
  }

  pushJournal(world, { type: 'MILESTONE', textKey: 'blessing', data: { clan: clan.name } })
  return true
}

export function canWork(creature: Creature): boolean {
  return creature.health > 0 &&
    creature.hunger > WORK_MIN_HUNGER &&
    creature.behavior !== 'FLEEING' &&
    creature.behavior !== 'COURTING' &&
    creature.behavior !== 'SLEEPING'
}

function inWater(world: WorldState, x: number, y: number): boolean {
  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight
  if (!terrain || !tw || !th) return false
  const px = Math.floor(x / TERRAIN_CELL_SIZE)
  const py = Math.floor(y / TERRAIN_CELL_SIZE)
  if (px < 0 || px >= tw || py < 0 || py >= th) return false
  return terrain[py * tw + px] === 0
}

/** Nearest living plant, used as the wood source. Meat is food, not lumber. */
export function nearestPlant(world: WorldState, x: number, y: number) {
  let best: { x: number; y: number } | undefined
  let bestDistSq = Infinity
  for (const plant of world.plants) {
    if (plant.type === 'MEAT') continue
    if (world.scratchpad.deletedPlantIds.has(plant.id)) continue
    const dx = plant.x - x
    const dy = plant.y - y
    const distSq = dx * dx + dy * dy
    if (distSq < bestDistSq) {
      bestDistSq = distSq
      best = { x: plant.x, y: plant.y }
    }
  }
  return best
}

/** Nearest rock cell centre, the stone source. Mining turns the cell to dirt. */
export function nearestRockCell(world: WorldState, x: number, y: number): { x: number; y: number } | undefined {
  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight
  if (!terrain || !tw || !th) return undefined
  let best: { x: number; y: number } | undefined
  let bestDistSq = Infinity
  for (let py = 0; py < th; py++) {
    for (let px = 0; px < tw; px++) {
      if (terrain[py * tw + px] !== 3) continue
      const cx = (px + 0.5) * TERRAIN_CELL_SIZE
      const cy = (py + 0.5) * TERRAIN_CELL_SIZE
      const dx = cx - x
      const dy = cy - y
      const distSq = dx * dx + dy * dy
      if (distSq < bestDistSq) {
        bestDistSq = distSq
        best = { x: cx, y: cy }
      }
    }
  }
  return best
}

function neededResource(site: Structure, def: StructureDef): 'WOOD' | 'STONE' | null {
  if (site.wood < def.woodCost) return 'WOOD'
  if ((site.stone ?? 0) < def.stoneCost) return 'STONE'
  return null
}

function findGatherPoint(world: WorldState, creature: Creature, resource: 'WOOD' | 'STONE') {
  if (resource === 'WOOD') return nearestPlant(world, creature.x, creature.y) ?? null
  return nearestRockCell(world, creature.x, creature.y) ?? null
}

/** A dry spot near a point; without terrain every point is dry. */
export function findLandNear(world: WorldState, x: number, y: number): { x: number; y: number } | null {
  const margin = 60
  const clampX = Math.max(margin, Math.min(world.worldWidth - margin, x))
  const clampY = Math.max(margin, Math.min(world.worldHeight - margin, y))
  if (!inWater(world, clampX, clampY)) return { x: clampX, y: clampY }

  for (let ring = 1; ring <= 30; ring++) {
    for (let step = -ring; step <= ring; step++) {
      const candidates = [
        { x: clampX + step * TERRAIN_CELL_SIZE, y: clampY - ring * TERRAIN_CELL_SIZE },
        { x: clampX + step * TERRAIN_CELL_SIZE, y: clampY + ring * TERRAIN_CELL_SIZE },
        { x: clampX - ring * TERRAIN_CELL_SIZE, y: clampY + step * TERRAIN_CELL_SIZE },
        { x: clampX + ring * TERRAIN_CELL_SIZE, y: clampY + step * TERRAIN_CELL_SIZE },
      ]
      for (const candidate of candidates) {
        const cx = Math.max(margin, Math.min(world.worldWidth - margin, candidate.x))
        const cy = Math.max(margin, Math.min(world.worldHeight - margin, candidate.y))
        if (!inWater(world, cx, cy)) return { x: cx, y: cy }
      }
    }
  }
  return null
}

function siteIsClear(world: WorldState, x: number, y: number): boolean {
  return (world.structures ?? []).every((structure) => {
    const dx = structure.x - x
    const dy = structure.y - y
    return dx * dx + dy * dy > 80 * 80
  })
}

/**
 * A dry, unoccupied spot near a point. The first structure sits at the clan
 * centre; every later one must move out of its neighbours' footprint, so this
 * rings outward instead of giving up on an occupied centre.
 */
export function findBuildSpot(world: WorldState, x: number, y: number): { x: number; y: number } | null {
  const candidate = findLandNear(world, x, y)
  if (candidate && siteIsClear(world, candidate.x, candidate.y)) return candidate

  const margin = 60
  const clampX = Math.max(margin, Math.min(world.worldWidth - margin, x))
  const clampY = Math.max(margin, Math.min(world.worldHeight - margin, y))
  for (let ring = 1; ring <= 16; ring++) {
    for (let step = -ring; step <= ring; step++) {
      const points = [
        { x: clampX + step * TERRAIN_CELL_SIZE, y: clampY - ring * TERRAIN_CELL_SIZE },
        { x: clampX + step * TERRAIN_CELL_SIZE, y: clampY + ring * TERRAIN_CELL_SIZE },
        { x: clampX - ring * TERRAIN_CELL_SIZE, y: clampY + step * TERRAIN_CELL_SIZE },
        { x: clampX + ring * TERRAIN_CELL_SIZE, y: clampY + step * TERRAIN_CELL_SIZE },
      ]
      for (const point of points) {
        const cx = Math.max(margin, Math.min(world.worldWidth - margin, point.x))
        const cy = Math.max(margin, Math.min(world.worldHeight - margin, point.y))
        if (!inWater(world, cx, cy) && siteIsClear(world, cx, cy)) return { x: cx, y: cy }
      }
    }
  }
  return null
}

function createBlueprint(
  world: WorldState, clanId: string, type: StructureType, x: number, y: number,
): Structure {
  const def = STRUCTURE_DEFS[type]
  const structure: Structure = {
    id: crypto.randomUUID(),
    type,
    x, y,
    clanId,
    health: def.maxHealth,
    maxHealth: def.maxHealth,
    progress: 0,
    wood: 0,
    stone: 0,
  }
  spawnStructure(world, structure)
  return structure
}

/** Members close enough to work a building, in stable array order. */
function tendersNear(members: Creature[], structure: Structure, radius: number): Creature[] {
  const tenders: Creature[] = []
  for (const member of members) {
    const dx = member.x - structure.x
    const dy = member.y - structure.y
    if (dx * dx + dy * dy > radius * radius) continue
    tenders.push(member)
    if (tenders.length >= MAX_TENDERS) break
  }
  return tenders
}

function bestLevel(creatures: Creature[], skill: WorkSkill): number {
  return creatures.reduce((max, creature) => Math.max(max, skillLevel(creature, skill)), 0)
}

function applyFarm(world: WorldState, structure: Structure, members: Creature[]): void {
  const tenders = tendersNear(members, structure, FARM_RADIUS)
  const harvest = hasPower(world, 'divine-harvest') ? 2 : 1
  const interval = FARM_INTERVAL / harvest / (1 + bestLevel(tenders, 'FARMER') * 0.15)
  if (world.totalTime - (structure.lastActionAt ?? 0) < interval) return
  structure.lastActionAt = world.totalTime
  for (const tender of tenders) grantSkill(tender, 'FARMER', SKILL_XP.TEND)

  let living = 0
  for (const plant of world.plants) {
    if (plant.type !== 'MEAT') living++
  }
  if (living >= getPlantCap(world.worldWidth, world.worldHeight)) return

  spawnPlant(world, {
    id: nextPlantId(),
    type: 'PLANT',
    x: Math.max(20, Math.min(world.worldWidth - 20, structure.x + (random() - 0.5) * FARM_RADIUS * 2)),
    y: Math.max(20, Math.min(world.worldHeight - 20, structure.y + (random() - 0.5) * FARM_RADIUS * 2)),
    growthStage: 0.6,
    wobblePhase: random() * Math.PI * 2,
  })
}

function applyHut(members: Creature[], structure: Structure): void {
  for (const member of members) {
    const dx = member.x - structure.x
    const dy = member.y - structure.y
    if (dx * dx + dy * dy > HUT_RADIUS * HUT_RADIUS) continue
    // Shelter means rest is cheaper: a small steady meal while at home.
    member.hunger = Math.min(100, member.hunger + HUT_HUNGER_PER_SECOND)
  }
}

/**
 * A mine digs: every interval it turns one nearby rock cell into dirt and
 * delivers the stone to its clan's open construction site.
 */
function applyMine(world: WorldState, structure: Structure): void {
  if (world.totalTime - (structure.lastActionAt ?? 0) < MINE_INTERVAL) return
  const site = (world.structures ?? []).find((entry) => entry.clanId === structure.clanId && entry.progress < 1)
  if (!site) return
  const def = STRUCTURE_DEFS[site.type]
  if ((site.stone ?? 0) >= def.stoneCost) return

  const rock = nearestRockCell(world, structure.x, structure.y)
  if (!rock) return
  const dx = rock.x - structure.x
  const dy = rock.y - structure.y
  if (dx * dx + dy * dy > MINE_RADIUS * MINE_RADIUS) return

  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  if (!terrain || !tw) return
  const px = Math.floor(rock.x / TERRAIN_CELL_SIZE)
  const py = Math.floor(rock.y / TERRAIN_CELL_SIZE)
  terrain[py * tw + px] = 1 // mined out: the map visibly changes
  world.flags.terrainChanged = true
  site.stone = (site.stone ?? 0) + STONE_PER_ROCK_CELL
  structure.lastActionAt = world.totalTime
}

/**
 * A shrine collects devotion and mends the faithful nearby. Faith is banked on
 * the clan for the Phase 3 economy; the heal is its visible effect today.
 */
function applyShrine(world: WorldState, members: Creature[], structure: Structure): void {
  if (world.totalTime - (structure.lastActionAt ?? 0) < SHRINE_INTERVAL) return
  const clan = world.clans?.find((entry) => entry.id === structure.clanId)
  if (!clan) return
  structure.lastActionAt = world.totalTime

  // An offering turns stored materials into devotion; a poor shrine still prays.
  const stock = clan.stockpile
  let offered = false
  if (stock && (stock.wood > 0 || stock.stone > 0)) {
    if (stock.wood > 0) stock.wood -= 1
    else stock.stone -= 1
    offered = true
  }
  const tenders = tendersNear(members, structure, SHRINE_RADIUS)
  const shaman = bestLevel(tenders, 'SHAMAN')
  const devotion = clampDevotion((clan.devotion ?? 0) + DEVOTION_SHRINE + (offered ? DEVOTION_OFFERING : 0))
  clan.devotion = devotion
  creditDevotion(world, 'faith',
    SHRINE_FAITH + Math.floor(devotion / DEVOTION_PER_FAITH) + Math.floor(shaman / 2) + (offered ? 1 : 0) +
    (hasPower(world, 'deep-roots') ? 1 : 0))

  for (const tender of tenders) grantSkill(tender, 'SHAMAN', SKILL_XP.TEND)
  for (const member of members) {
    const dx = member.x - structure.x
    const dy = member.y - structure.y
    if (dx * dx + dy * dy > SHRINE_RADIUS * SHRINE_RADIUS) continue
    member.health = Math.min(member.maxHealth, member.health + SHRINE_HEAL + shaman * 2)
  }
}

/**
 * Predator pressure on a settlement: nearby carnivores chew the building,
 * while a wall of the same clan blocks the raid entirely. Undamaged and
 * abandoned structures heal slowly, so a settlement recovers between hunts.
 */
function applyRaid(world: WorldState, structure: Structure, raiders: Creature[], walls: Structure[] | undefined): void {
  const sheltered = structure.type !== 'WALL' && walls !== undefined &&
    isInsideWall(walls, structure.x, structure.y)

  let nearby = 0
  if (!sheltered) {
    const byClan = new Map<string, number>()
    for (const raider of raiders) {
      if (raider.clanId === structure.clanId) continue
      const dx = raider.x - structure.x
      const dy = raider.y - structure.y
      if (dx * dx + dy * dy > RAID_RADIUS * RAID_RADIUS) continue
      nearby++
      if (raider.clanId) byClan.set(raider.clanId, (byClan.get(raider.clanId) ?? 0) + 1)
    }
    for (const [clanId, count] of byClan) {
      adjustRelation(world, structure.clanId, clanId, RELATION_RAID * count)
    }
  }

  if (nearby === 0) {
    structure.health = Math.min(structure.maxHealth, structure.health + STRUCTURE_REGEN)
    return
  }

  structure.health -= nearby * RAID_DAMAGE_PER_RAIDER
  if (structure.health > 0) return

  structure.health = 0
  killStructure(world, structure.id)
  const clan = world.clans?.find((entry) => entry.id === structure.clanId)
  pushJournal(world, {
    type: 'MILESTONE',
    textKey: 'structureLost',
    data: { clan: clan?.name ?? 'A clan', structure: STRUCTURE_DEFS[structure.type].name },
  })
}

function applyGranary(world: WorldState, members: Creature[], structure: Structure): void {
  const tenders = tendersNear(members, structure, GRANARY_RADIUS)
  const meal = GRANARY_MEAL + bestLevel(tenders, 'HEALER') * 5
  if (world.totalTime - (structure.lastActionAt ?? 0) < GRANARY_INTERVAL) return
  for (const member of members) {
    if (member.hunger >= GRANARY_HUNGER_THRESHOLD) continue
    const dx = member.x - structure.x
    const dy = member.y - structure.y
    if (dx * dx + dy * dy > GRANARY_RADIUS * GRANARY_RADIUS) continue
    structure.lastActionAt = world.totalTime
    for (const tender of tenders) grantSkill(tender, 'HEALER', SKILL_XP.TEND)
    member.hunger = Math.min(100, member.hunger + meal)
    break
  }
}

/**
 * Once per second: keep one construction site per clan, run finished
 * structures' effects, and assign up to three fed adults to gather or build.
 */
/**
 * Journals a clan's climb up the settlement ladder, once per stage. The last
 * seen level per clan is transient (scratchpad): a save reload re-observes
 * silently instead of replaying old announcements.
 */
function announceStageChanges(world: WorldState): void {
  const lastSeen = world.scratchpad.lastSettlementStages ?? (world.scratchpad.lastSettlementStages = new Map())
  for (const clan of world.clans ?? []) {
    if (clan.extinctAt !== undefined) continue
    const stage = settlementStage(clanStructures(world, clan.id))
    const previous = lastSeen.get(clan.id)
    lastSeen.set(clan.id, stage.level)
    if (previous === undefined || stage.level <= previous) continue
    pushJournal(world, {
      type: 'MILESTONE', textKey: 'clanStageUp',
      data: { clan: clan.name, stage: stage.label },
    })
  }
}

export function tickSettlements(world: WorldState): void {
  if (world.creatures.length === 0) {
    world.scratchpad.shelteredIds = undefined
    return
  }
  const orders = world.scratchpad.workOrders ?? (world.scratchpad.workOrders = new Map())
  const sheltered = new Set<string>()
  world.scratchpad.shelteredIds = sheltered
  const wallsByClan = new Map<string, Structure[]>()
  for (const structure of world.structures ?? []) {
    if (structure.type !== 'WALL' || structure.progress < 1) continue
    const walls = wallsByClan.get(structure.clanId) ?? []
    walls.push(structure)
    wallsByClan.set(structure.clanId, walls)
  }
  // Only hungry predators raid; a sated pack passing through does no damage.
  const raiders = world.creatures.filter((creature) =>
    creature.diet === 'CARNIVORE' && creature.health > 0 && creature.hunger < 90)

  // Drop orders whose worker is gone or whose site is finished/destroyed.
  const living = new Set(world.creatures.map((creature) => creature.id))
  for (const [id, order] of [...orders]) {
    if (!living.has(id)) { orders.delete(id); continue }
    const site = (world.structures ?? []).find((structure) => structure.id === order.structureId)
    if (!site || site.progress >= 1) orders.delete(id)
  }

  const members = new Map<string, Creature[]>()
  for (const creature of world.creatures) {
    if (!creature.clanId) continue
    const list = members.get(creature.clanId)
    if (list) list.push(creature)
    else members.set(creature.clanId, [creature])
  }

  for (const [clanId, group] of members) {
    const structures = clanStructures(world, clanId)
    const walls = wallsByClan.get(clanId)
    if (walls) {
      for (const member of group) {
        if (isInsideWall(walls, member.x, member.y)) sheltered.add(member.id)
      }
    }

    for (const structure of structures) {
      if (structure.progress < 1 || structure.health <= 0) continue
      applyRaid(world, structure, raiders, walls)
      if (structure.health <= 0) continue
      if (structure.type === 'FARM') applyFarm(world, structure, group)
      else if (structure.type === 'HUT') applyHut(group, structure)
      else if (structure.type === 'GRANARY') applyGranary(world, group, structure)
      else if (structure.type === 'MINE') applyMine(world, structure)
      else if (structure.type === 'SHRINE') applyShrine(world, group, structure)
    }

    let site = structures.find((structure) => structure.progress < 1)
    if (!site) {
      const nextType = nextStructureType(structures)
      if (!nextType) continue
      if (group.length < 2) continue
      if ((world.structures?.length ?? 0) >= MAX_STRUCTURES) continue
      let sumX = 0
      let sumY = 0
      for (const member of group) { sumX += member.x; sumY += member.y }
      const centre = { x: sumX / group.length, y: sumY / group.length }
      // A mine belongs beside its stone, not in the middle of the houses.
      const anchor = nextType === 'MINE' ? nearestRockCell(world, centre.x, centre.y) ?? centre : centre
      const point = findBuildSpot(world, anchor.x, anchor.y)
      if (!point) continue
      site = createBlueprint(world, clanId, nextType, point.x, point.y)
    }

    const depot = clanNest(world, clanId)
    // A bigger settlement can put more hands to work, up to a hard cap.
    const workerCap = Math.min(MAX_WORKERS_CAP,
      MAX_WORKERS_PER_CLAN + structures.filter((entry) => entry.progress >= 1).length)
    // Send whoever is best at the site's current need: a born builder to raise
    // it, a practiced miner or forager to supply it.
    const needed = neededResource(site, STRUCTURE_DEFS[site.type])
    const relevant: WorkSkill = !needed ? 'BUILDER' : needed === 'STONE' ? 'MINER' : 'FORAGER'
    const workers = group
      .filter(canWork)
      .sort((x, y) => skillLevel(y, relevant) - skillLevel(x, relevant) || y.hunger - x.hunger)
      .slice(0, workerCap)
    const workerIds = new Set(workers.map((worker) => worker.id))
    for (const [id, order] of orders) {
      if (order.structureId === site.id && !workerIds.has(id)) orders.delete(id)
    }
    for (const worker of workers) {
      if (orders.has(worker.id) && orders.get(worker.id)!.structureId === site.id) continue
      const order = assignWorkOrder(world, worker, site, depot)
      if (order) orders.set(worker.id, order)
    }
  }

  announceStageChanges(world)
}

/**
 * Picks a worker's next job: build when the site is supplied, load from the
 * nest stores when they hold the missing material, otherwise harvest wild.
 */
function assignWorkOrder(
  world: WorldState,
  worker: Creature,
  site: Structure,
  depot: Structure | undefined,
): WorkOrder | null {
  const def = STRUCTURE_DEFS[site.type]
  const needed = neededResource(site, def)
  if (!needed) {
    return {
      structureId: site.id, phase: 'BUILD', resource: 'WOOD',
      gatherX: site.x, gatherY: site.y, timer: 0, carried: 0, fromStockpile: false,
    }
  }

  const stock = depot ? clanStockpile(world, site.clanId) : undefined
  if (stock && stock[stockKey(needed)] > 0) {
    return {
      structureId: site.id, phase: 'GATHER', resource: needed,
      gatherX: depot!.x, gatherY: depot!.y, timer: 0, carried: 0, fromStockpile: true,
    }
  }

  let resource = needed
  let point = findGatherPoint(world, worker, resource)
  if (!point) {
    resource = needed === 'WOOD' ? 'STONE' : 'WOOD'
    point = findGatherPoint(world, worker, resource)
  }
  if (!point) return null
  return {
    structureId: site.id, phase: 'GATHER', resource,
    gatherX: point.x, gatherY: point.y, timer: 0, carried: 0, fromStockpile: false,
  }
}

/**
 * Per frame: steer workers and resolve their job. Runs after NavigationSystem
 * so work overrides wandering, but never while fleeing, courting, sleeping or
 * swimming (the water escape owns that direction).
 */
export function updateWork(world: WorldState, dt: number): void {
  const orders = world.scratchpad.workOrders
  if (!orders || orders.size === 0) return

  for (const creature of world.creatures) {
    const order = orders.get(creature.id)
    if (!order) continue
    if (creature.health <= 0 || creature.hunger < 10) { orders.delete(creature.id); continue }
    if (creature.behavior === 'FLEEING' || creature.behavior === 'COURTING' || creature.behavior === 'SLEEPING') continue
    if (inWater(world, creature.x, creature.y)) continue

    const site = (world.structures ?? []).find((structure) => structure.id === order.structureId)
    if (!site || site.progress >= 1) { orders.delete(creature.id); continue }
    const def = STRUCTURE_DEFS[site.type]

    const targetX = order.phase === 'GATHER' ? order.gatherX : site.x
    const targetY = order.phase === 'GATHER' ? order.gatherY : site.y
    const dx = targetX - creature.x
    const dy = targetY - creature.y
    const distSq = dx * dx + dy * dy

    if (distSq > WORK_REACH * WORK_REACH) {
      const dist = Math.sqrt(distSq) || 1
      creature.direction.vx = dx / dist
      creature.direction.vy = dy / dist
      continue
    }

    order.timer += dt
    if (order.phase === 'GATHER') {
      if (order.timer < GATHER_TIME) continue
      order.timer = 0
      if (!fillLoad(world, creature, order, site)) { orders.delete(creature.id); continue }
      if (keepGathering(world, creature, order, site, def)) continue
      order.phase = 'HAUL'
    } else if (order.phase === 'HAUL') {
      if (order.timer < HAUL_TIME) continue
      order.timer = 0
      deliverLoad(world, order, site, def)
      if (!retargetOrder(world, creature, order, site, def)) orders.delete(creature.id)
    } else {
      site.progress = Math.min(1, site.progress + (dt / def.buildTime) * buildSpeedMultiplier(creature))
      if (site.progress >= 1) {
        site.builtAt = world.totalTime
        grantSkill(creature, 'BUILDER', SKILL_XP.BUILD)
        const clan = world.clans?.find((entry) => entry.id === site.clanId)
        pushJournal(world, {
          type: 'MILESTONE',
          textKey: 'structureBuilt',
          data: { clan: clan?.name ?? 'A clan', structure: def.name },
        })
        orders.delete(creature.id)
      }
    }
  }
}

/**
 * Loads the worker's hands up to its carry capacity, from the nest stores or a
 * wild source. Returns false only when the worker has nothing and no source.
 */
function fillLoad(world: WorldState, creature: Creature, order: WorkOrder, site: Structure): boolean {
  const room = Math.max(0, carryCapacity(creature) - order.carried)

  if (order.fromStockpile) {
    const stock = clanStockpile(world, site.clanId)
    if (!stock) return order.carried > 0
    const key = stockKey(order.resource)
    const load = Math.min(room, stock[key])
    if (load <= 0) return order.carried > 0
    stock[key] -= load
    order.carried += load
    return true
  }

  if (order.resource === 'WOOD') {
    const plant = world.plants.find((entry) =>
      entry.type !== 'MEAT' &&
      !world.scratchpad.deletedPlantIds.has(entry.id) &&
      Math.hypot(entry.x - order.gatherX, entry.y - order.gatherY) < 20)
    if (!plant) return order.carried > 0
    order.carried += plantWoodYield(plant) + yieldBonus(creature, 'FORAGER')
    grantSkill(creature, 'FORAGER', SKILL_XP.GATHER)
    killPlant(world, plant.id)
    return true
  }

  const terrain = world.scratchpad.terrain
  const tw = world.scratchpad.terrainWidth
  const th = world.scratchpad.terrainHeight
  if (!terrain || !tw || !th) return order.carried > 0
  const px = Math.floor(order.gatherX / TERRAIN_CELL_SIZE)
  const py = Math.floor(order.gatherY / TERRAIN_CELL_SIZE)
  if (px < 0 || px >= tw || py < 0 || py >= th || terrain[py * tw + px] !== 3) {
    return order.carried > 0
  }
  terrain[py * tw + px] = 1 // mined out
  world.flags.terrainChanged = true
  order.carried += STONE_PER_ROCK_CELL + yieldBonus(creature, 'MINER')
  grantSkill(creature, 'MINER', SKILL_XP.MINE)
  return true
}

/** True while the worker should keep loading instead of hauling what it has. */
function keepGathering(
  world: WorldState,
  creature: Creature,
  order: WorkOrder,
  site: Structure,
  def: StructureDef,
): boolean {
  if (order.carried >= carryCapacity(creature)) return false
  if (!neededResource(site, def)) return false
  // A load from stores already took all that fit or all that was left.
  if (order.fromStockpile) return false

  const point = findGatherPoint(world, creature, order.resource)
  if (!point) return false
  order.gatherX = point.x
  order.gatherY = point.y
  return true
}

/** Delivers the load to the site; surplus goes to the nest stores, if any. */
function deliverLoad(world: WorldState, order: WorkOrder, site: Structure, def: StructureDef): void {
  const remaining = order.resource === 'WOOD'
    ? Math.max(0, def.woodCost - site.wood)
    : Math.max(0, def.stoneCost - (site.stone ?? 0))
  const deposit = Math.min(order.carried, remaining)

  if (order.resource === 'WOOD') site.wood += deposit
  else site.stone = (site.stone ?? 0) + deposit
  order.carried -= deposit
  if (order.carried <= 0) return

  const stock = clanNest(world, site.clanId) ? clanStockpile(world, site.clanId) : undefined
  if (stock) stock[stockKey(order.resource)] += order.carried
  order.carried = 0
}

/** Chooses the next phase after a haul: build, load from stores, or harvest. */
function retargetOrder(
  world: WorldState,
  creature: Creature,
  order: WorkOrder,
  site: Structure,
  def: StructureDef,
): boolean {
  const needed = neededResource(site, def)
  if (!needed) {
    order.phase = 'BUILD'
    return true
  }

  const depot = clanNest(world, site.clanId)
  const stock = depot ? clanStockpile(world, site.clanId) : undefined
  if (stock && stock[stockKey(needed)] > 0) {
    order.phase = 'GATHER'
    order.resource = needed
    order.fromStockpile = true
    order.gatherX = depot!.x
    order.gatherY = depot!.y
    return true
  }

  const point = findGatherPoint(world, creature, needed)
  if (!point) return false
  order.phase = 'GATHER'
  order.resource = needed
  order.fromStockpile = false
  order.gatherX = point.x
  order.gatherY = point.y
  return true
}

/**
 * Moves a newborn to the edge of its clan's nest, if one exists. Deterministic:
 * the offset comes from the parent's position, not the PRNG.
 */
export function moveBabyToNest(world: WorldState, parent: Creature, baby: Creature): void {
  const nest = clanNest(world, baby.clanId ?? parent.clanId)
  if (!nest) return
  const dx = parent.x - nest.x
  const dy = parent.y - nest.y
  const dist = Math.hypot(dx, dy) || 1
  baby.x = Math.max(10, Math.min(world.worldWidth - 10, nest.x + (dx / dist) * 30))
  baby.y = Math.max(10, Math.min(world.worldHeight - 10, nest.y + (dy / dist) * 30))
}
