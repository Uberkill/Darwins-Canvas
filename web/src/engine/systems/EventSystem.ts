import { random } from '../random'
import type { WorldEventType, WorldState } from '../../types'
import { pushJournal } from '../journal'
import { spawnPlant, nextPlantId } from '../entityManager'
import { getPlantCap } from '../../constants'

/**
 * EventSystem - "Acts of God": seeded, telegraphed world events.
 *
 * Every event is bounded in effect and duration. The scheduler draws from the
 * engine PRNG, so a seeded session replays the exact same events.
 */
export const EVENT_LABELS: Record<WorldEventType, string> = {
  METEOR: 'Meteor Strike',
  PLAGUE: 'Plague',
  BLOOM: 'Bloom',
  MIGRATION: 'Migration Wave',
  COLD_SNAP: 'Cold Snap',
}

const FIRST_EVENT_DELAY = 120
const MIN_EVENT_GAP = 90
const MAX_EVENT_GAP = 180
const WARNING_SECONDS = 5

const PLAGUE_DURATION = 12
const PLAGUE_DPS = 3
const COLD_SNAP_DURATION = 30
const COLD_SNAP_EXTRA_HUNGER = 0.5

const METEOR_DAMAGE = 150
const BLOOM_PLANTS = 30

/**
 * The meteor blast itself: radial damage, panic and a lightning flash.
 * Shared by the random Act of God and the priced Strike a Meteor act; the
 * caller decides how the event is logged.
 */
export function strikeMeteorAt(world: WorldState, x: number, y: number): void {
  const radius = Math.min(220, Math.max(120, Math.min(world.worldWidth, world.worldHeight) * 0.15))
  const radiusSq = radius * radius

  for (const creature of world.creatures) {
    if (creature.health <= 0) continue
    const dx = creature.x - x
    const dy = creature.y - y
    if (dx * dx + dy * dy > radiusSq) continue
    creature.health -= METEOR_DAMAGE
    creature.lastDamageCause = 'EVENT'
    creature.hitTimer = Math.max(creature.hitTimer, 0.5)
    creature.panicTimer = Math.max(creature.panicTimer, 2)
  }

  if (!world.visualEffects) world.visualEffects = []
  world.visualEffects.push({
    id: crypto.randomUUID(),
    type: 'LIGHTNING',
    x, y,
    timer: 0.8,
    maxTimer: 0.8,
    seed: random(),
  })
}

export class EventSystem {
  static update(world: WorldState, dt: number): void {
    if (world.scratchpad.eventsDisabled) return

    this.applyActiveEffects(world, dt)
    this.tickSchedule(world)
  }

  private static tickSchedule(world: WorldState): void {
    const pad = world.scratchpad
    if (pad.nextEventAt === undefined) {
      pad.nextEventAt = world.totalTime + FIRST_EVENT_DELAY
      return
    }
    if (world.totalTime < pad.nextEventAt) return

    // Telegraph the event before it happens.
    if (!pad.pendingEvent) {
      pad.pendingEvent = { type: this.pickEvent(world), applyAt: world.totalTime + WARNING_SECONDS }
      return
    }
    if (world.totalTime < pad.pendingEvent.applyAt) return

    const type = pad.pendingEvent.type
    pad.pendingEvent = undefined
    pad.lastEventType = type
    pad.lastEventAt = world.totalTime
    this.applyEvent(world, type)
    pad.nextEventAt = world.totalTime + MIN_EVENT_GAP + random() * (MAX_EVENT_GAP - MIN_EVENT_GAP)
  }

  /** One weighted draw; always consumes exactly one random value. */
  private static pickEvent(world: WorldState): WorldEventType {
    const entries: [WorldEventType, number][] = [
      ['METEOR', 1],
      ['PLAGUE', world.creatures.length >= 15 ? 2 : 0],
      ['BLOOM', world.plants.length < 40 ? 2 : 0.5],
      ['MIGRATION', world.creatures.length < 10 ? 2 : 0.5],
      ['COLD_SNAP', 1.5],
    ]
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
    let roll = random() * total
    for (const [type, weight] of entries) {
      roll -= weight
      if (roll <= 0) return type
    }
    return 'METEOR'
  }

  private static applyEvent(world: WorldState, type: WorldEventType): void {
    switch (type) {
      case 'METEOR': this.meteor(world); break
      case 'PLAGUE': this.plague(world); break
      case 'BLOOM': this.bloom(world); break
      case 'MIGRATION': this.migration(world); break
      case 'COLD_SNAP': this.coldSnap(world); break
    }
  }

  private static meteor(world: WorldState): void {
    strikeMeteorAt(world, random() * world.worldWidth, random() * world.worldHeight)
    pushJournal(world, { type: 'EVENT', textKey: 'eventMeteor' })
  }

  private static plague(world: WorldState): void {
    const victims = world.creatures.filter((creature) => creature.health > 0 && random() < 0.25)
    world.scratchpad.plagueVictims = victims
    world.scratchpad.activeEvent = { type: 'PLAGUE', endsAt: world.totalTime + PLAGUE_DURATION }
    pushJournal(world, { type: 'EVENT', textKey: 'eventPlague' })
  }

  private static bloom(world: WorldState): void {
    // Respect the plant cap: this event used to push the ecosystem over its
    // carrying capacity (the soak invariant caught 99 living plants vs a cap of 71).
    const cap = getPlantCap(world.worldWidth, world.worldHeight)
    let living = 0
    for (const p of world.plants) {
      if (p.type !== 'MEAT' && !world.scratchpad.deletedPlantIds.has(p.id)) living++
    }
    const count = Math.min(BLOOM_PLANTS, Math.max(0, cap - living))
    for (let i = 0; i < count; i++) {
      spawnPlant(world, {
        id: nextPlantId(),
        type: 'PLANT',
        x: random() * world.worldWidth,
        y: random() * world.worldHeight,
        growthStage: 1,
        wobblePhase: random() * Math.PI * 2,
      })
    }
    pushJournal(world, { type: 'EVENT', textKey: 'eventBloom' })
  }

  private static migration(world: WorldState): void {
    const pad = world.scratchpad
    if (pad.immigrationDisabled) return
    if (!pad.pendingImmigrations) pad.pendingImmigrations = []

    const diets = ['HERBIVORE', 'CARNIVORE', 'OMNIVORE'] as const
    const count = 2 + Math.floor(random() * 3)
    for (let i = 0; i < count; i++) {
      pad.pendingImmigrations.push(diets[Math.floor(random() * diets.length)])
    }
    pushJournal(world, { type: 'EVENT', textKey: 'eventMigration' })
  }

  private static coldSnap(world: WorldState): void {
    world.scratchpad.activeEvent = { type: 'COLD_SNAP', endsAt: world.totalTime + COLD_SNAP_DURATION }
    pushJournal(world, { type: 'EVENT', textKey: 'eventColdSnap' })
  }

  private static applyActiveEffects(world: WorldState, dt: number): void {
    const pad = world.scratchpad
    const active = pad.activeEvent
    if (!active) return

    if (world.totalTime >= active.endsAt) {
      pad.activeEvent = undefined
      pad.plagueVictims = undefined
      return
    }

    if (active.type === 'PLAGUE') {
      for (const victim of pad.plagueVictims ?? []) {
        if (victim.health <= 0) continue
        victim.health -= PLAGUE_DPS * dt
        victim.lastDamageCause = 'EVENT'
        victim.hitTimer = Math.max(victim.hitTimer, 0.2)
      }
    } else if (active.type === 'COLD_SNAP') {
      for (const creature of world.creatures) {
        creature.hunger -= COLD_SNAP_EXTRA_HUNGER * dt
      }
    }
  }
}
