import type { Creature, Structure, WorldState } from '../types'
import { creatureRole, grantSkill, SKILL_XP } from './skills'
import { clanStructures, WORK_REACH } from './settlements'

/**
 * roles.ts - profession as behaviour, not just a label.
 *
 * Runs after work and war steering, and only for idle, fed creatures: a
 * healer walks to the wounded, a farmer or shaman drifts back to their
 * building. It never overrides fleeing, courting, sleeping or an active job.
 */
export const ROLE_SIGHT = 320
export const HEAL_RATE = 1.5
/** Only tend clanmates below this share of their health. */
export const HEAL_LOW = 0.6
export const ROLE_MIN_HUNGER = 40
export const ROLE_ARRIVED = 80
export const REPAIR_RATE = 3

function steerTo(creature: Creature, x: number, y: number): void {
  const dx = x - creature.x
  const dy = y - creature.y
  const distSq = dx * dx + dy * dy
  if (distSq <= ROLE_ARRIVED * ROLE_ARRIVED) return
  const dist = Math.sqrt(distSq) || 1
  creature.direction.vx = dx / dist
  creature.direction.vy = dy / dist
}

function tendWounded(world: WorldState, healer: Creature, dt: number): void {
  if (!healer.clanId) return
  let patient: Creature | undefined
  let worst = HEAL_LOW

  for (const other of world.creatures) {
    if (other.id === healer.id || other.clanId !== healer.clanId || other.health <= 0) continue
    const ratio = other.health / other.maxHealth
    if (ratio >= worst) continue
    const dx = other.x - healer.x
    const dy = other.y - healer.y
    if (dx * dx + dy * dy > ROLE_SIGHT * ROLE_SIGHT) continue
    patient = other
    worst = ratio
  }
  if (!patient) return

  steerTo(healer, patient.x, patient.y)
  const dx = patient.x - healer.x
  const dy = patient.y - healer.y
  if (dx * dx + dy * dy > WORK_REACH * WORK_REACH) return
  patient.health = Math.min(patient.maxHealth, patient.health + HEAL_RATE * dt)
  grantSkill(healer, 'HEALER', SKILL_XP.TEND * dt)
}

/** An idle builder patches the clan's most battered finished building. */
function repairDamaged(world: WorldState, builder: Creature, dt: number): void {
  if (!builder.clanId) return
  let target: Structure | undefined
  let worst = 1

  for (const structure of clanStructures(world, builder.clanId)) {
    if (structure.progress < 1 || structure.health >= structure.maxHealth) continue
    const ratio = structure.health / structure.maxHealth
    if (ratio >= worst) continue
    const dx = structure.x - builder.x
    const dy = structure.y - builder.y
    if (dx * dx + dy * dy > ROLE_SIGHT * ROLE_SIGHT) continue
    target = structure
    worst = ratio
  }
  if (!target) return

  steerTo(builder, target.x, target.y)
  const dx = target.x - builder.x
  const dy = target.y - builder.y
  if (dx * dx + dy * dy > WORK_REACH * WORK_REACH) return
  target.health = Math.min(target.maxHealth, target.health + REPAIR_RATE * dt)
  grantSkill(builder, 'BUILDER', SKILL_XP.TEND * dt)
}

const ROLE_BUILDING = { FARMER: 'FARM', SHAMAN: 'SHRINE' } as const

export function updateRoles(world: WorldState, dt: number): void {
  for (const creature of world.creatures) {
    if (creature.health <= 0) continue
    if (creature.behavior !== 'WANDERING') continue
    if (creature.hunger < ROLE_MIN_HUNGER) continue
    if (world.scratchpad.workOrders?.has(creature.id)) continue
    if (world.scratchpad.warParties?.has(creature.id)) continue

    const role = creatureRole(creature)
    if (!role) continue

    if (role.skill === 'HEALER') {
      tendWounded(world, creature, dt)
      continue
    }
    if (role.skill === 'BUILDER') {
      repairDamaged(world, creature, dt)
      continue
    }

    const buildingType = ROLE_BUILDING[role.skill as keyof typeof ROLE_BUILDING]
    if (!buildingType) continue
    const building = clanStructures(world, creature.clanId ?? '')
      .find((structure) => structure.type === buildingType && structure.progress >= 1)
    if (building) steerTo(creature, building.x, building.y)
  }
}
