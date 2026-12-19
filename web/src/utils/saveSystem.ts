import type { WorldState, Creature, Plant, JournalEntry, LineageNode, Clan, Structure, Devotion, ClanRelation } from '../types'
import { sanitizeCreature, sanitizePlant } from './entityValidation'
import { CLAN_TRADITIONS } from '../engine/clans'
import { hashSeed } from '../engine/random'

const DB_NAME = 'darwins-canvas-saves'
const STORE_NAME = 'slots'
// Metadata mirror: lets the title screen list slots without materializing
// every full save (terrain, baked sprites, lineage) into memory.
const META_STORE_NAME = 'slot_meta'
const DB_VERSION = 2

/**
 * Version of the persisted SaveSlotData shape. Bump this whenever a field is
 * removed or its meaning changes, and add a branch to migrateSave().
 */
export const SAVE_VERSION = 13

export interface SaveSlotMetadata {
  id: string
  name: string
  lastSaved: number
  creatureCount: number
}

export interface SaveSlotData extends SaveSlotMetadata {
  version?: number;
  creatures: Creature[]
  plants: Plant[];
  timeOfDay: number;
  weather: 'CLEAR' | 'RAIN' | 'DROUGHT';
  totalTime: number;
  mapSizeMultiplier?: number;
  terrain?: Uint8Array;
  terrainWidth?: number;
  terrainHeight?: number;
  worldWidth?: number;
  worldHeight?: number;
  journal?: JournalEntry[];
  lineage?: LineageNode[];
  clans?: Clan[];
  structures?: Structure[];
  relations?: ClanRelation[];
  devotion?: Devotion;
  powers?: string[];
}

let dbPromise: Promise<IDBDatabase> | null = null

function getDB(): Promise<IDBDatabase> {
  const cached = dbPromise
  if (cached) return cached

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    let settled = false

    request.onerror = () => {
      settled = true
      reject(request.error)
    }
    // Another tab holds an older connection (or a pending delete). Without
    // this the open promise never settles and every save silently hangs.
    request.onblocked = () => {
      settled = true
      reject(new Error('Save storage is blocked by another tab. Close other Darwin\'s Canvas tabs and try again.'))
    }
    request.onsuccess = () => {
      const db = request.result
      if (settled) {
        // The caller already got a rejection; don't leak this connection.
        db.close()
        return
      }
      // Best effort: without it the browser may evict saves under storage
      // pressure. Ignored where the API does not exist (or is denied).
      navigator.storage?.persist?.().catch(() => {})
      // A future DB_VERSION bump in another tab needs this connection to
      // close, otherwise its upgrade blocks forever.
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(META_STORE_NAME)) {
        db.createObjectStore(META_STORE_NAME, { keyPath: 'id' })
      }
    }
  })

  // Never cache a rejected open request: one transient failure would
  // disable saves and loads for the rest of the session.
  opening.catch(() => {
    if (dbPromise === opening) dbPromise = null
  })
  dbPromise = opening
  return opening
}

/** Closes the cached connection so the database can be deleted or upgraded. */
export async function closeSaveDB(): Promise<void> {
  const pending = dbPromise
  dbPromise = null
  if (!pending) return
  try {
    (await pending).close()
  } catch {
    // The open request already failed; nothing to close.
  }
}

/**
 * Upgrades older save payloads to the current shape. Legacy saves (version
 * undefined) predate explicit world dimensions and map size tracking.
 */
export function migrateSave(data: SaveSlotData): SaveSlotData {
  let migrated = data
  const version = migrated.version ?? 1

  if (version < 2) {
    migrated = {
      ...migrated,
      version: 2,
      mapSizeMultiplier: migrated.mapSizeMultiplier ?? 1,
      creatures: migrated.creatures ?? [],
      plants: migrated.plants ?? [],
      timeOfDay: migrated.timeOfDay ?? 0.1,
      weather: migrated.weather ?? 'CLEAR',
      totalTime: migrated.totalTime ?? 0,
    }
  }

  if (version < 3) {
    migrated = {
      ...migrated,
      version: 3,
      journal: migrated.journal ?? [],
      lineage: migrated.lineage ?? [],
    }
  }

  if (version < 4) {
    migrated = {
      ...migrated,
      version: 4,
      clans: migrated.clans ?? [],
    }
  }

  if (version < 5) {
    // Culture fields are additive; normalize them here so the registry has a
    // stable shape even for saves written before memes existed.
    migrated = {
      ...migrated,
      version: 5,
      clans: (Array.isArray(migrated.clans) ? migrated.clans : [])
        .filter((clan): clan is Clan => !!clan && typeof clan === 'object')
        .map((clan) => ({
          ...clan,
          culture: Number.isFinite(clan.culture) ? clan.culture : 0,
          discovered: Array.isArray(clan.discovered)
            ? clan.discovered.filter((meme): meme is string => typeof meme === 'string')
            : [],
        })),
    }
  }

  // Always sanitize, even for current-version payloads: imports are
  // user-supplied JSON and the simulation assumes these are real arrays of
  // well-formed records (it pushes/splices/searches them directly).
  if (version < 6) {
    migrated = {
      ...migrated,
      version: 6,
      structures: migrated.structures ?? [],
    }
  }

  if (version < 7) {
    // Clan stockpiles are additive; the final clan pass below normalizes them
    // for every version, including imported current-version payloads.
    migrated = { ...migrated, version: 7 }
  }

  if (version < 8) {
    // Faith used to live on clans; the v9 branch folds it into the devotion pool.
    migrated = { ...migrated, version: 8 }
  }

  if (version < 9) {
    // One pool replaced per-clan faith: carry every worshipper's points over
    // so a long-running save does not lose its devotion.
    const carriedFaith = (Array.isArray(migrated.clans) ? migrated.clans : []).reduce((sum, clan) => {
      const faith = (clan as { faith?: unknown })?.faith
      return sum + (typeof faith === 'number' && Number.isFinite(faith) ? faith : 0)
    }, 0)
    migrated = {
      ...migrated,
      version: 9,
      devotion: migrated.devotion ?? { faith: carriedFaith, fear: 0 },
    }
  }

  if (version < 10) {
    migrated = { ...migrated, version: 10, relations: migrated.relations ?? [] }
  }

  if (version < 11) {
    // Clan devotion is additive; the final clan pass below seeds it.
    migrated = { ...migrated, version: 11 }
  }

  if (version < 12) {
    // Creature skills are additive; sanitizeCreature fills them in.
    migrated = { ...migrated, version: 12 }
  }

  if (version < 13) {
    migrated = { ...migrated, version: 13, powers: migrated.powers ?? [] }
  }

  const creatures = Array.isArray(migrated.creatures)
    ? migrated.creatures.map(sanitizeCreature).filter((c): c is Creature => c !== null)
    : []
  const plants = Array.isArray(migrated.plants)
    ? migrated.plants.map(sanitizePlant).filter((p): p is Plant => p !== null)
    : []

  return {
    ...migrated,
    creatures,
    plants,
    creatureCount: creatures.length,
    journal: Array.isArray(migrated.journal) ? migrated.journal.filter(isJournalEntry) : [],
    lineage: Array.isArray(migrated.lineage) ? migrated.lineage.filter(isLineageNode) : [],
    clans: Array.isArray(migrated.clans) ? migrated.clans.filter(isClan).map(sanitizeClan) : [],
    structures: Array.isArray(migrated.structures) ? migrated.structures.filter(isStructure) : [],
    relations: sanitizeRelations(migrated.relations),
    powers: Array.isArray(migrated.powers)
      ? migrated.powers.filter((id): id is string => typeof id === 'string')
      : [],
    devotion: {
      faith: Math.max(0, Number.isFinite(migrated.devotion?.faith) ? migrated.devotion!.faith : 0),
      fear: Math.max(0, Number.isFinite(migrated.devotion?.fear) ? migrated.devotion!.fear : 0),
    },
  }
}

const isJournalEntry = (entry: unknown): entry is JournalEntry => {
  const e = entry as JournalEntry
  return !!e && typeof e === 'object' &&
    typeof e.type === 'string' &&
    typeof e.textKey === 'string' &&
    Number.isFinite(e.t)
}

const isClan = (clan: unknown): clan is Clan => {
  const c = clan as Clan
  return !!c && typeof c === 'object' &&
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    typeof c.color === 'string' &&
    Number.isFinite(c.foundedAt) &&
    (c.extinctAt === undefined || Number.isFinite(c.extinctAt)) &&
    (c.culture === undefined || Number.isFinite(c.culture)) &&
    (c.tradition === undefined || CLAN_TRADITIONS.includes(c.tradition)) &&
    (c.discovered === undefined ||
      (Array.isArray(c.discovered) && c.discovered.every((meme) => typeof meme === 'string')))
}

/**
 * Repairs persisted clan resources. Legacy per-clan `faith` is dropped: the
 * v9 migration already folded it into the world's devotion pool.
 */
const sanitizeClan = (clan: Clan): Clan => {
  const clean = { ...clan } as Clan & { faith?: number }
  delete clean.faith
  return {
    ...clean,
    // Additive field: old saves get a stable tradition from their clan id.
    tradition: clan.tradition && CLAN_TRADITIONS.includes(clan.tradition)
      ? clan.tradition
      : CLAN_TRADITIONS[hashSeed(clan.id) % CLAN_TRADITIONS.length],
    stockpile: {
      wood: Math.max(0, Number.isFinite(clan.stockpile?.wood) ? clan.stockpile!.wood : 0),
      stone: Math.max(0, Number.isFinite(clan.stockpile?.stone) ? clan.stockpile!.stone : 0),
    },
    devotion: Math.max(0, Math.min(100, Number.isFinite(clan.devotion) ? clan.devotion! : 0)),
  }
}

const VALID_STRUCTURE_TYPES: Structure['type'][] = ['NEST', 'FARM', 'MINE', 'HUT', 'GRANARY', 'WALL', 'SHRINE']

const isStructure = (structure: unknown): structure is Structure => {
  const s = structure as Structure
  return !!s && typeof s === 'object' &&
    typeof s.id === 'string' &&
    VALID_STRUCTURE_TYPES.includes(s.type) &&
    typeof s.clanId === 'string' &&
    Number.isFinite(s.x) && Number.isFinite(s.y) &&
    Number.isFinite(s.health) && Number.isFinite(s.maxHealth) &&
    Number.isFinite(s.progress) && Number.isFinite(s.wood) &&
    (s.stone === undefined || Number.isFinite(s.stone)) &&
    (s.builtAt === undefined || Number.isFinite(s.builtAt))
}

const isRelation = (relation: unknown): relation is ClanRelation => {
  const r = relation as ClanRelation
  return !!r && typeof r === 'object' &&
    typeof r.a === 'string' && typeof r.b === 'string' &&
    Number.isFinite(r.value)
}

/** One record per unordered pair, ids ordered, value clamped to its range. */
function sanitizeRelations(raw: unknown): ClanRelation[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const relations: ClanRelation[] = []
  for (const entry of raw) {
    if (!isRelation(entry)) continue
    const [a, b] = entry.a < entry.b ? [entry.a, entry.b] : [entry.b, entry.a]
    if (a === b) continue
    const key = `${a}|${b}`
    if (seen.has(key)) continue
    seen.add(key)
    relations.push({ a, b, value: Math.max(-100, Math.min(100, entry.value)) })
  }
  return relations
}

const isLineageNode = (node: unknown): node is LineageNode => {
  const n = node as LineageNode
  return !!n && typeof n === 'object' &&
    typeof n.id === 'string' &&
    (n.parentId === null || n.parentId === undefined || typeof n.parentId === 'string') &&
    typeof n.name === 'string' &&
    Number.isFinite(n.generation)
}

function toMetadata(data: SaveSlotData): SaveSlotMetadata {
  return {
    id: data.id,
    name: data.name,
    lastSaved: data.lastSaved,
    creatureCount: data.creatureCount,
  }
}

function writeSave(data: SaveSlotData): Promise<void> {
  return getDB().then((db) => new Promise<void>((resolve, reject) => {
    // "strict" asks the browser to confirm the write hit persistent storage
    // before reporting the transaction as committed. The metadata mirror is
    // written in the same transaction, so it can never disagree with the slot.
    const transaction = db.transaction([STORE_NAME, META_STORE_NAME], 'readwrite', { durability: 'strict' })
    transaction.objectStore(STORE_NAME).put(data)
    transaction.objectStore(META_STORE_NAME).put(toMetadata(data))

    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error ?? new Error('Save transaction aborted'))
  }))
}

export async function saveGame(slotId: string, world: WorldState, slotName: string): Promise<void> {
  // We only extract the serializable core state, avoiding things like hoveredEntityId.
  const data: SaveSlotData = {
    id: slotId,
    version: SAVE_VERSION,
    name: slotName,
    lastSaved: Date.now(),
    creatureCount: world.creatures.length,
    creatures: world.creatures,
    plants: world.plants,
    timeOfDay: world.timeOfDay,
    totalTime: world.totalTime,
    weather: world.weather,
    mapSizeMultiplier: world.mapSizeMultiplier,
    terrain: world.scratchpad?.terrain,
    terrainWidth: world.scratchpad?.terrainWidth,
    terrainHeight: world.scratchpad?.terrainHeight,
    worldWidth: world.worldWidth,
    worldHeight: world.worldHeight,
    journal: world.journal ?? [],
    lineage: world.lineage ?? [],
    clans: world.clans ?? [],
    structures: world.structures ?? [],
    relations: world.relations ?? [],
    devotion: world.devotion,
    powers: world.powers ?? [],
  }

  await writeSave(data)
}

export async function loadGame(slotId: string): Promise<SaveSlotData | null> {
  const db = await getDB()
  const raw = await new Promise<SaveSlotData | null>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.get(slotId)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve((request.result as SaveSlotData) ?? null)
  })
  return raw ? migrateSave(raw) : null
}

export const SAVE_FILE_EXTENSION = '.darwin.json'

// Import-side sanity limits: a corrupt or hostile file must not be able to
// allocate an unbounded world or a million entities.
const MAX_IMPORT_CREATURES = 5000
const MAX_IMPORT_PLANTS = 5000
const MIN_WORLD_DIMENSION = 500
const MAX_WORLD_DIMENSION = 20000

/** Serializes a slot into a downloadable JSON file. */
export async function exportSave(slotId: string): Promise<Blob | null> {
  const save = await loadGame(slotId)
  if (!save) return null

  const payload = {
    ...save,
    app: 'darwins-canvas',
    exportVersion: 1,
    exportedAt: Date.now(),
  }
  return new Blob([JSON.stringify(payload)], { type: 'application/json' })
}

/**
 * JSON turns the terrain Uint8Array into an object keyed by index, so rebuild
 * the typed array on import; downstream code expects a real Uint8Array.
 */
function normalizeTerrain(terrain: unknown): Uint8Array | undefined {
  if (terrain instanceof Uint8Array) return terrain
  if (Array.isArray(terrain)) return Uint8Array.from(terrain)
  if (terrain && typeof terrain === 'object') {
    const values = Object.values(terrain as Record<string, number>)
    if (values.length > 0 && values.every((v) => typeof v === 'number')) {
      return Uint8Array.from(values)
    }
  }
  return undefined
}

/** Parses and validates an imported save file. Throws on bad input. */
export function parseImportedSave(json: string): SaveSlotData {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('This file is not valid JSON.')
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error("This file is not a Darwin's Canvas save.")
  }
  const raw = parsed as Record<string, unknown>

  if (!Array.isArray(raw.creatures) || !Array.isArray(raw.plants)) {
    throw new Error("This file is not a Darwin's Canvas save.")
  }

  const isCreatureLike = (c: unknown): boolean => {
    if (!c || typeof c !== 'object') return false
    const record = c as Record<string, unknown>
    return typeof record.id === 'string' &&
      Number.isFinite(record.x) && Number.isFinite(record.y)
  }
  if (!raw.creatures.every(isCreatureLike)) {
    throw new Error('This save contains invalid creature data.')
  }

  // Bound what a file can make the app allocate or render. The journal and
  // lineage caps are enforced elsewhere; these are the import-side limits.
  if (raw.creatures.length > MAX_IMPORT_CREATURES || raw.plants.length > MAX_IMPORT_PLANTS) {
    throw new Error('This save is too large to import.')
  }
  for (const dimension of [raw.worldWidth, raw.worldHeight]) {
    if (dimension === undefined) continue
    if (typeof dimension !== 'number' || !Number.isFinite(dimension) ||
        dimension < MIN_WORLD_DIMENSION || dimension > MAX_WORLD_DIMENSION) {
      throw new Error('This save has an unsupported world size.')
    }
  }

  const terrain = normalizeTerrain(raw.terrain)
  if (terrain) {
    const tw = raw.terrainWidth
    const th = raw.terrainHeight
    // Legacy saves can carry terrain without dimensions (the loader falls back
    // to the world size). Only reject dimensions that contradict the data.
    if (Number.isFinite(tw) && Number.isFinite(th) && terrain.length !== (tw as number) * (th as number)) {
      throw new Error('This save contains invalid terrain data.')
    }
  }

  return migrateSave({
    ...(raw as unknown as SaveSlotData),
    terrain,
  })
}

/** Replaces a slot with the contents of an imported save file. */
export async function importSave(slotId: string, json: string): Promise<void> {
  const data = parseImportedSave(json)
  await writeSave({
    ...data,
    id: slotId,
    name: typeof data.name === 'string' && data.name.trim()
      ? data.name.trim().slice(0, 60)
      : 'Imported Ecosystem',
    lastSaved: Date.now(),
    creatureCount: data.creatures.length,
  })
}

export async function listSaves(): Promise<SaveSlotMetadata[]> {
  const db = await getDB()

  const metadata = await new Promise<SaveSlotMetadata[]>((resolve, reject) => {
    const transaction = db.transaction(META_STORE_NAME, 'readonly')
    const request = transaction.objectStore(META_STORE_NAME).getAll()
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result as SaveSlotMetadata[])
  })

  // Slots written before the metadata store existed: read each full record
  // once, backfill its metadata, and never touch it again.
  const known = new Set(metadata.map((m) => m.id))
  const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const request = transaction.objectStore(STORE_NAME).getAllKeys()
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })

  for (const key of keys) {
    if (typeof key !== 'string' || known.has(key)) continue
    const save = await loadGame(key)
    if (!save) continue
    const entry = toMetadata(save)
    metadata.push(entry)
    await new Promise<void>((resolve) => {
      const transaction = db.transaction(META_STORE_NAME, 'readwrite')
      transaction.objectStore(META_STORE_NAME).put(entry)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => resolve() // best effort: it will retry next time
    })
  }

  return metadata
}

export async function deleteGame(slotId: string): Promise<void> {
  const db = await getDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME, META_STORE_NAME], 'readwrite')
    transaction.objectStore(STORE_NAME).delete(slotId)
    transaction.objectStore(META_STORE_NAME).delete(slotId)

    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error ?? new Error('Delete transaction aborted'))
  })
}
