import type { Creature, Structure, WorldState } from '../types'
import { killPlant, spawnStructure } from './entityManager'
import { pushJournal } from './journal'
import { TERRAIN_CELL_SIZE } from './worldRef'

/**
 * settlements.ts - creatures that work together on a home.
 *
 * A clan short of a home stakes out a blueprint near its members. Workers
 * gather wood by harvesting plants (a real ecological trade-off: food becomes
 * building material), haul it to the site, and build. Finished nests become
 * the clan's spawn point. Work is a transient scratchpad map, never saved.
 */
export const NEST_WOOD_COST = 4
export const NEST_BUILD_TIME = 8
export const NEST_MAX_HEALTH = 120
export const GATHER_TIME = 2
export const HAUL_TIME = 0.4
export const WORK_REACH = 34
export const MAX_WORKERS_PER_CLAN = 3
export const WORK_MIN_HUNGER = 35
export const MAX_STRUCTURES = 240

export function clanStructures(world: WorldState, clanId: string): Structure[] {
  return (world.structures ?? []).filter((structure) => structure.clanId === clanId)
}

/** The clan's finished nest, if any - the settlement's anchor. */
export function clanNest(world: WorldState, clanId: string | undefined): Structure | undefined {
  if (!clanId) return undefined
  return (world.structures ?? []).find((structure) =>
    structure.clanId === clanId && structure.type === 'NEST' && structure.progress >= 1)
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

function createBlueprint(world: WorldState, clanId: string, x: number, y: number): Structure {
  const structure: Structure = {
    id: crypto.randomUUID(),
    type: 'NEST',
    x, y,
    clanId,
    health: NEST_MAX_HEALTH,
    maxHealth: NEST_MAX_HEALTH,
    progress: 0,
    wood: 0,
  }
  spawnStructure(world, structure)
  return structure
}

/**
 * Once per second: keep one construction site per clan, and assign up to three
 * fed adults to gather or build. Rebuilt from scratch is not needed - existing
 * orders are kept while their site lives.
 */
export function tickSettlements(world: WorldState): void {
  if (world.creatures.length === 0) return
  const orders = world.scratchpad.workOrders ?? (world.scratchpad.workOrders = new Map())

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
    let site = (world.structures ?? []).find((structure) => structure.clanId === clanId && structure.progress < 1)
    if (!site) {
      if (group.length < 2) continue
      if (clanStructures(world, clanId).some((structure) => structure.progress >= 1)) continue
      if ((world.structures?.length ?? 0) >= MAX_STRUCTURES) continue
      let sumX = 0
      let sumY = 0
      for (const member of group) { sumX += member.x; sumY += member.y }
      const point = findLandNear(world, sumX / group.length, sumY / group.length)
      if (!point || !siteIsClear(world, point.x, point.y)) continue
      site = createBlueprint(world, clanId, point.x, point.y)
    }

    const workers = group.filter(canWork).slice(0, MAX_WORKERS_PER_CLAN)
    for (const worker of workers) {
      if (orders.has(worker.id) && orders.get(worker.id)!.structureId === site.id) continue
      const plant = nearestPlant(world, worker.x, worker.y)
      if (!plant) continue
      orders.set(worker.id, {
        structureId: site.id,
        phase: site.wood < NEST_WOOD_COST ? 'GATHER' : 'BUILD',
        gatherX: plant.x,
        gatherY: plant.y,
        timer: 0,
      })
    }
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
      const plant = world.plants.find((entry) =>
        entry.type !== 'MEAT' &&
        !world.scratchpad.deletedPlantIds.has(entry.id) &&
        Math.hypot(entry.x - order.gatherX, entry.y - order.gatherY) < 20)
      if (!plant) { orders.delete(creature.id); continue }
      killPlant(world, plant.id)
      order.phase = 'HAUL'
      order.timer = 0
    } else if (order.phase === 'HAUL') {
      if (order.timer < HAUL_TIME) continue
      site.wood += 1
      order.timer = 0
      if (site.wood >= NEST_WOOD_COST) {
        order.phase = 'BUILD'
      } else {
        const plant = nearestPlant(world, creature.x, creature.y)
        if (!plant) { orders.delete(creature.id); continue }
        order.phase = 'GATHER'
        order.gatherX = plant.x
        order.gatherY = plant.y
      }
    } else {
      site.progress = Math.min(1, site.progress + dt / NEST_BUILD_TIME)
      if (site.progress >= 1) {
        site.builtAt = world.totalTime
        const clan = world.clans?.find((entry) => entry.id === site.clanId)
        pushJournal(world, {
          type: 'MILESTONE',
          textKey: 'nestBuilt',
          data: { clan: clan?.name ?? 'A clan' },
        })
        orders.delete(creature.id)
      }
    }
  }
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
