import type { Creature, CreatureSize, Decal, DietType, MovementType, Plant } from '../types'

const SKILL_IDS = ['BUILDER', 'MINER', 'FORAGER', 'GUARD', 'FARMER', 'HEALER', 'SHAMAN'] as const

/**
 * entityValidation.ts - repairs persisted entity records before they enter the
 * simulation.
 *
 * Saves and imports are user-supplied data. The engine assumes creatures have
 * finite stats, positive maxHealth, valid enum traits and sane timers; a record
 * missing any of those used to throw in LifeSystem on every fixed step, or turn
 * into an immortal NaN creature. We reject records that cannot be simulated and
 * repair the rest with safe defaults.
 */

const SIZES: readonly CreatureSize[] = ['SMALL', 'MEDIUM', 'LARGE']
const MOVEMENTS: readonly MovementType[] = ['CRAWLER', 'HOPPER', 'PACER']
const DIETS: readonly DietType[] = ['HERBIVORE', 'OMNIVORE', 'CARNIVORE']
const STATES = ['IDLE', 'MOVING', 'EATING', 'JUMPING', 'PAUSED', 'FIGHTING'] as const
const BEHAVIORS = ['WANDERING', 'FORAGING', 'FLEEING', 'SLEEPING', 'COURTING', 'CARING'] as const
const MOODS = ['HAPPY', 'SCARED', 'HUNGRY', 'SLEEPY', 'ANGRY', 'JOY', 'LOVE', 'GRIEF'] as const

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? value as T : fallback
}

function timer(value: unknown): number {
  return Math.max(0, finite(value, 0))
}

function optionalId(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return value
  return typeof value === 'string' ? value : null
}

function validSkills(value: unknown): Creature['skills'] {
  if (!value || typeof value !== 'object') return undefined
  const source = value as Record<string, unknown>
  const skills: NonNullable<Creature['skills']> = {}
  for (const id of SKILL_IDS) {
    const xp = source[id]
    if (typeof xp === 'number' && Number.isFinite(xp) && xp > 0) skills[id] = xp
  }
  return Object.keys(skills).length > 0 ? skills : undefined
}

function validDecals(value: unknown): Decal[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is Decal => {
    if (!entry || typeof entry !== 'object') return false
    const d = entry as Partial<Decal>
    return (d.type === 'EYE' || d.type === 'MOUTH') &&
      typeof d.style === 'string' &&
      [d.x, d.y, d.scale, d.rotation].every((n) => typeof n === 'number' && Number.isFinite(n))
  })
}

/**
 * Repairs one persisted creature, or returns null when it is too malformed to
 * simulate safely.
 */
export function sanitizeCreature(raw: unknown): Creature | null {
  if (!raw || typeof raw !== 'object') return null
  const c = raw as Partial<Creature> & Record<string, unknown>

  if (typeof c.id !== 'string' || c.id.length === 0) return null
  if (typeof c.x !== 'number' || !Number.isFinite(c.x)) return null
  if (typeof c.y !== 'number' || !Number.isFinite(c.y)) return null

  const baseStats = c.baseStats
  if (!baseStats || typeof baseStats !== 'object') return null
  const maxHealth   = finite(baseStats.maxHealth, NaN)
  const baseSpeed   = finite(baseStats.speed, NaN)
  const baseSight   = finite(baseStats.sightRadius, NaN)
  const baseRender  = finite(baseStats.renderScale, NaN)
  const baseDamage  = finite(baseStats.damage, NaN)
  if (![maxHealth, baseSpeed, baseSight, baseRender, baseDamage].every(Number.isFinite)) return null
  if (maxHealth <= 0 || baseRender <= 0) return null

  const maxStamina = Math.max(1, finite(c.maxStamina, 100))
  const direction = c.direction && typeof c.direction === 'object' ? c.direction : { vx: 0, vy: 0 }
  const rawMaxAge = finite(c.maxAge, 300)
  const maxAge = rawMaxAge > 0 ? rawMaxAge : 300

  const baked = c.bakedSprites
  const bakedSprites = baked && typeof baked === 'object' &&
    [baked.IDLE, baked.SLEEPING, baked.EATING, baked.FIGHTING].every((s) => typeof s === 'string')
    ? { IDLE: baked.IDLE, SLEEPING: baked.SLEEPING, EATING: baked.EATING, FIGHTING: baked.FIGHTING }
    : undefined

  return {
    ...c,
    id: c.id,
    x: c.x,
    y: c.y,
    name: typeof c.name === 'string' && c.name ? c.name : 'Unknown',
    parentId: optionalId(c.parentId),
    drawingData: typeof c.drawingData === 'string' ? c.drawingData : '',
    size: oneOf(c.size, SIZES, 'MEDIUM'),
    movement: oneOf(c.movement, MOVEMENTS, 'CRAWLER'),
    diet: oneOf(c.diet, DIETS, 'HERBIVORE'),
    z: clamp(finite(c.z, 0), 0, 1000),
    speed: Math.max(1, finite(c.speed, baseSpeed)),
    hungerDrainRate: Math.max(0.01, finite(c.hungerDrainRate, 1)),
    renderScale: Math.max(0.1, finite(c.renderScale, baseRender)),
    maxHealth,
    damage: Math.max(0, finite(c.damage, baseDamage)),
    health: clamp(finite(c.health, maxHealth), 0.001, 1e6),
    hunger: clamp(finite(c.hunger, 50), 0, 100),
    direction: { vx: finite(direction.vx, 0), vy: finite(direction.vy, 0) },
    state: oneOf(c.state, STATES, 'IDLE'),
    behavior: oneOf(c.behavior, BEHAVIORS, 'WANDERING'),
    targetId: typeof c.targetId === 'string' ? c.targetId : null,
    sightRadius: Math.max(1, finite(c.sightRadius, baseSight)),
    age: Math.max(0, finite(c.age, 0)),
    maxAge,
    generation: Math.max(1, Math.floor(finite(c.generation, 1))),
    currentScale: clamp(finite(c.currentScale, 1), 0.05, 3),
    panicTimer: timer(c.panicTimer),
    stamina: clamp(finite(c.stamina, maxStamina), 0, maxStamina),
    maxStamina,
    lungeTimer: timer(c.lungeTimer),
    lungeCooldownTimer: timer(c.lungeCooldownTimer),
    eatingTimer: timer(c.eatingTimer),
    hopPhase: finite(c.hopPhase, 0),
    hopPauseTimer: timer(c.hopPauseTimer),
    pacerMoveTimer: timer(c.pacerMoveTimer),
    pacerPauseTimer: timer(c.pacerPauseTimer),
    pacerPaused: Boolean(c.pacerPaused),
    reproductionCooldown: timer(c.reproductionCooldown),
    mateId: optionalId(c.mateId),
    courtshipTimer: timer(c.courtshipTimer),
    griefTimer: timer(c.griefTimer),
    bondId: optionalId(c.bondId),
    careTimer: timer(c.careTimer),
    careTargetId: optionalId(c.careTargetId),
    lastSpokenAt: timer(c.lastSpokenAt),
    speechUntil: timer(c.speechUntil),
    lastAlarmAt: timer(c.lastAlarmAt),
    bravery: clamp(finite(c.bravery, 0.3), 0, 1),
    kills: Math.max(0, Math.floor(finite(c.kills, 0))),
    foodEaten: Math.max(0, Math.floor(finite(c.foodEaten, 0))),
    level: clamp(Math.floor(finite(c.level, 1)), 1, 10),
    mood: oneOf(c.mood, MOODS, 'HAPPY'),
    intent: typeof c.intent === 'string' ? c.intent : '',
    decals: validDecals(c.decals),
    clanId: typeof c.clanId === 'string' ? c.clanId : undefined,
    knowledge: Array.isArray(c.knowledge)
      ? c.knowledge.filter((meme): meme is string => typeof meme === 'string')
      : undefined,
    skills: validSkills(c.skills),
    hueShift: finite(c.hueShift, 0),
    baseDrainRate: Math.max(0.01, finite(c.baseDrainRate, 1)),
    baseStats: {
      speed: baseSpeed,
      sightRadius: baseSight,
      maxHealth,
      renderScale: baseRender,
      damage: baseDamage,
    },
    bakedSprites,
    hitTimer: timer(c.hitTimer),
  }
}

/** Repairs one persisted plant, or returns null when it cannot be placed. */
export function sanitizePlant(raw: unknown): Plant | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Partial<Plant>

  if (typeof p.id !== 'string' || p.id.length === 0) return null
  if (typeof p.x !== 'number' || !Number.isFinite(p.x)) return null
  if (typeof p.y !== 'number' || !Number.isFinite(p.y)) return null

  return {
    ...p,
    id: p.id,
    x: p.x,
    y: p.y,
    type: p.type === 'MEAT' ? 'MEAT' : 'PLANT',
    growthStage: clamp(finite(p.growthStage, 1), 0, 1),
    wobblePhase: finite(p.wobblePhase, 0),
  }
}
