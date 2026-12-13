import type { WorldState } from '../types'
import { getClan } from './clans'
import { clanNest, clanStructures, isInsideWall, STRUCTURE_DEFS } from './settlements'
import { ALLY_AT, adjustRelation, getRelation, pairKey, WAR_AT } from './relations'
import { killStructure } from './entityManager'
import { pushJournal } from './journal'
import { grantSkill, siegeMultiplier, SKILL_XP } from './skills'
import { hasPower } from './powers'

/**
 * war.ts - organised conflict between clans.
 *
 * A clan pair below WAR_AT sends up to two adults to march on the other's
 * settlement and batter its buildings. War drags on: after WAR_TIMEOUT the
 * pair is exhausted into an uneasy peace. Orders and timers are transient
 * scratchpad data keyed by creature id, never saved.
 */
export const WAR_TIMEOUT = 180
export const WARRIORS_PER_SIDE = 2
export const WAR_PARTY_MIN_MEMBERS = 4
export const WAR_SIEGE_DPS = 6
export const WAR_REACH = 40
export const WAR_MIN_HUNGER = 25
export const PEACE_VALUE = -20
/** Relations a belligerent's ally loses with the enemy each second of war. */
export const ALLY_WAR_DRAG = 1

/** Fills a clan's war party up to its quota, targeting a given enemy clan. */
function assignParty(world: WorldState, clanId: string, enemyId: string): void {
  const parties = world.scratchpad.warParties ?? (world.scratchpad.warParties = new Map())
  const members = world.creatures.filter((creature) =>
    creature.clanId === clanId && creature.health > 0 && creature.age >= 30)
  if (members.length < WAR_PARTY_MIN_MEMBERS) return

  const quota = WARRIORS_PER_SIDE + (hasPower(world, 'warband') ? 1 : 0)
  let marching = 0
  for (const member of members) {
    if (parties.get(member.id)?.targetClanId === enemyId) marching++
  }
  if (marching >= quota) return

  const available = members
    .filter((member) => !parties.has(member.id) && member.hunger > WAR_MIN_HUNGER)
    .sort((x, y) =>
      y.damage * siegeMultiplier(y) - x.damage * siegeMultiplier(x) || y.health - x.health)
  for (const warrior of available) {
    if (marching >= quota) break
    parties.set(warrior.id, { targetClanId: enemyId })
    world.scratchpad.workOrders?.delete(warrior.id)
    marching++
  }
}

/**
 * Once per second: advance war clocks, force exhausted pairs into peace, and
 * keep each side's war party staffed.
 */
export function tickWar(world: WorldState): void {
  const relations = world.relations
  if (!relations || relations.length === 0) return
  const timers = world.scratchpad.warTimers ?? (world.scratchpad.warTimers = new Map())
  const parties = world.scratchpad.warParties ?? (world.scratchpad.warParties = new Map())

  const living = new Set(world.creatures.map((creature) => creature.id))
  for (const id of [...parties.keys()]) {
    if (!living.has(id)) parties.delete(id)
  }

  for (const relation of [...relations]) {
    const key = pairKey(relation.a, relation.b)
    if (relation.value > WAR_AT) {
      timers.delete(key)
      continue
    }

    const a = getClan(world, relation.a)
    const b = getClan(world, relation.b)
    if (!a || !b || a.extinctAt !== undefined || b.extinctAt !== undefined) {
      timers.delete(key)
      continue
    }

    const elapsed = (timers.get(key) ?? 0) + 1
    if (elapsed >= WAR_TIMEOUT) {
      relation.value = PEACE_VALUE
      timers.delete(key)
      for (const [id, party] of parties) {
        if (party.targetClanId === a.id || party.targetClanId === b.id) parties.delete(id)
      }
      pushJournal(world, {
        type: 'MILESTONE', textKey: 'warEnded',
        data: { a: a.name, b: b.name },
      })
      continue
    }
    timers.set(key, elapsed)

    assignParty(world, a.id, b.id)
    assignParty(world, b.id, a.id)
    pullAllies(world, a.id, b.id)
    pullAllies(world, b.id, a.id)
  }
}

/**
 * Allies drift toward the war: each second, a clan allied with one side loses
 * a point of relation with the other. A clan allied with both stays out.
 */
function pullAllies(world: WorldState, sideId: string, enemyId: string): void {
  for (const other of world.clans ?? []) {
    if (other.id === sideId || other.id === enemyId || other.extinctAt !== undefined) continue
    if (getRelation(world, sideId, other.id) < ALLY_AT) continue
    const againstEnemy = getRelation(world, enemyId, other.id)
    if (againstEnemy >= ALLY_AT || againstEnemy <= WAR_AT) continue
    adjustRelation(world, enemyId, other.id, -ALLY_WAR_DRAG)
  }
}

/**
 * Per frame: steer war parties to the enemy settlement and batter it once
 * they arrive. Runs after work so a war order outranks a job.
 */
export function updateWar(world: WorldState, dt: number): void {
  const parties = world.scratchpad.warParties
  if (!parties || parties.size === 0) return

  for (const creature of world.creatures) {
    const party = parties.get(creature.id)
    if (!party) continue
    if (creature.health <= 0 || creature.hunger < WAR_MIN_HUNGER) {
      parties.delete(creature.id)
      continue
    }
    if (!creature.clanId || getRelation(world, creature.clanId, party.targetClanId) > WAR_AT) {
      parties.delete(creature.id)
      continue
    }

    const defended = clanStructures(world, party.targetClanId)
    const walls = defended.filter((structure) => structure.type === 'WALL' && structure.progress >= 1)
    let target = clanNest(world, party.targetClanId) ??
      defended.find((structure) => structure.progress >= 1)
    // A wall is the siege's first obstacle: the nest behind it is out of reach
    // until the wall falls, matching how walls block predator raids.
    if (target && walls.length > 0 && isInsideWall(walls, target.x, target.y)) {
      target = walls[0]
    }
    if (!target) {
      parties.delete(creature.id)
      continue
    }

    const dx = target.x - creature.x
    const dy = target.y - creature.y
    const distSq = dx * dx + dy * dy
    if (distSq > WAR_REACH * WAR_REACH) {
      const dist = Math.sqrt(distSq) || 1
      creature.direction.vx = dx / dist
      creature.direction.vy = dy / dist
      continue
    }

    target.health -= WAR_SIEGE_DPS * siegeMultiplier(creature) * (hasPower(world, 'war-drums') ? 1.25 : 1) * dt
    grantSkill(creature, 'GUARD', SKILL_XP.SIEGE * dt)
    if (target.health > 0) continue
    target.health = 0
    killStructure(world, target.id)
    const defender = getClan(world, target.clanId)
    pushJournal(world, {
      type: 'MILESTONE', textKey: 'structureSieged',
      data: { clan: defender?.name ?? 'A clan', structure: STRUCTURE_DEFS[target.type].name },
    })
  }
}
