import type { CreatureSize, Decal, DietType, MovementType } from '../types'
import { decodeShareCode, encodeShareCode } from './shareCode'

/**
 * creatureCode.ts - one Darwinpedia creature as pasteable text.
 *
 * Rides the same share-code codec as worlds. Decoding is defensive: a code is
 * user-supplied text, so every field is validated before it may reach the
 * collection database or the canvas.
 */
export interface CreatureCodePayload {
  kind: 'creature'
  name: string
  diet: DietType
  movement: MovementType
  size: CreatureSize
  kills: number
  foodEaten: number
  age: number
  drawingData: string
  decals: Decal[]
  bakedSprites?: { IDLE: string; SLEEPING: string; EATING: string; FIGHTING: string }
  insightTitle?: string
  insightText?: string
}

const DIETS: readonly DietType[] = ['HERBIVORE', 'CARNIVORE', 'OMNIVORE']
const MOVEMENTS: readonly MovementType[] = ['CRAWLER', 'HOPPER', 'PACER']
const SIZES: readonly CreatureSize[] = ['SMALL', 'MEDIUM', 'LARGE']

function validDecals(value: unknown): Decal[] {
  if (!Array.isArray(value)) return []
  return value.filter((entry): entry is Decal => {
    if (!entry || typeof entry !== 'object') return false
    const decal = entry as Partial<Decal>
    return (decal.type === 'EYE' || decal.type === 'MOUTH') &&
      typeof decal.style === 'string' &&
      [decal.x, decal.y, decal.scale, decal.rotation].every((n) => typeof n === 'number' && Number.isFinite(n))
  })
}

function validSprites(value: unknown): CreatureCodePayload['bakedSprites'] {
  if (!value || typeof value !== 'object') return undefined
  const sprites = value as Record<string, unknown>
  const keys = ['IDLE', 'SLEEPING', 'EATING', 'FIGHTING'] as const
  if (!keys.every((key) => typeof sprites[key] === 'string')) return undefined
  return { IDLE: sprites.IDLE as string, SLEEPING: sprites.SLEEPING as string, EATING: sprites.EATING as string, FIGHTING: sprites.FIGHTING as string }
}

export async function encodeCreatureCode(payload: CreatureCodePayload): Promise<string> {
  return encodeShareCode(JSON.stringify(payload))
}

export async function decodeCreatureCode(code: string): Promise<CreatureCodePayload> {
  const text = await decodeShareCode(code)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('That code is not a creature code.')
  }

  if (!raw || typeof raw !== 'object') throw new Error('That code does not hold a creature.')
  const data = raw as Partial<CreatureCodePayload>
  if (data.kind !== 'creature') throw new Error('That code does not hold a creature.')
  if (typeof data.name !== 'string' || !data.name.trim()) throw new Error('The creature code has no name.')
  if (!DIETS.includes(data.diet as DietType)) throw new Error('The creature code has an unknown diet.')
  if (!MOVEMENTS.includes(data.movement as MovementType)) throw new Error('The creature code has an unknown movement.')
  if (!SIZES.includes(data.size as CreatureSize)) throw new Error('The creature code has an unknown size.')
  if (typeof data.drawingData !== 'string' || !data.drawingData.startsWith('data:image/')) {
    throw new Error('The creature code has no drawing.')
  }

  return {
    kind: 'creature',
    name: data.name.trim().slice(0, 40),
    diet: data.diet as DietType,
    movement: data.movement as MovementType,
    size: data.size as CreatureSize,
    kills: Number.isFinite(data.kills) ? Math.max(0, data.kills!) : 0,
    foodEaten: Number.isFinite(data.foodEaten) ? Math.max(0, data.foodEaten!) : 0,
    age: Number.isFinite(data.age) ? Math.max(0, data.age!) : 0,
    drawingData: data.drawingData,
    decals: validDecals(data.decals),
    bakedSprites: validSprites(data.bakedSprites),
    insightTitle: typeof data.insightTitle === 'string' ? data.insightTitle : undefined,
    insightText: typeof data.insightText === 'string' ? data.insightText : undefined,
  }
}
