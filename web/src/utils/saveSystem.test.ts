import { describe, it, expect, beforeEach, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { loadGame, saveGame, migrateSave, SAVE_VERSION, exportSave, importSave, parseImportedSave, closeSaveDB, listSaves, deleteGame } from './saveSystem'
import { createMockWorld, createMockCreature } from '../test/factories'

/** Reads a slot record straight from IndexedDB, bypassing migrateSave. */
function readRawSlot(slotId: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('darwins-canvas-saves')
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('slots', 'readonly')
      const get = tx.objectStore('slots').get(slotId)
      get.onsuccess = () => { db.close(); resolve(get.result as Record<string, unknown>) }
      get.onerror = () => { db.close(); reject(get.error) }
    }
    request.onerror = () => reject(request.error)
  })
}

describe('saveSystem Compatibility', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('stamps new saves with the current schema version', async () => {
    const world = createMockWorld()
    await saveGame('slot_versioned', world, 'Versioned Ecosystem')
    const loaded = await loadGame('slot_versioned')
    expect(loaded?.version).toBe(SAVE_VERSION)
  })

  it('deletes a save and its metadata', async () => {
    await saveGame('slot_delete', createMockWorld(), 'Bye')
    expect(await loadGame('slot_delete')).not.toBeNull()
    expect((await listSaves()).some((s) => s.id === 'slot_delete')).toBe(true)

    await deleteGame('slot_delete')

    expect(await loadGame('slot_delete')).toBeNull()
    expect((await listSaves()).some((s) => s.id === 'slot_delete')).toBe(false)
  })

  it('backfills metadata for slots written before the metadata store existed', async () => {    await saveGame('slot_orphan', createMockWorld(), 'Orphan')
    // Remove the metadata mirror behind saveSystem's back.
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('darwins-canvas-saves')
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('slot_meta', 'readwrite')
        tx.objectStore('slot_meta').delete('slot_orphan')
        tx.oncomplete = () => { db.close(); resolve() }
        tx.onerror = () => reject(tx.error)
      }
      request.onerror = () => reject(request.error)
    })

    const saves = await listSaves()

    const entry = saves.find((s) => s.id === 'slot_orphan')
    expect(entry?.name).toBe('Orphan')
    // Backfilled exactly once, not again for every listed key.
    expect(saves.filter((s) => s.id === 'slot_orphan')).toHaveLength(1)

    // The backfill must also WRITE the metadata back, not just report it.
    const stored = await new Promise<{ name?: string } | undefined>((resolve, reject) => {
      const request = indexedDB.open('darwins-canvas-saves')
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('slot_meta', 'readonly')
        const get = tx.objectStore('slot_meta').get('slot_orphan')
        get.onsuccess = () => { db.close(); resolve(get.result as { name?: string } | undefined) }
        get.onerror = () => { db.close(); reject(get.error) }
      }
      request.onerror = () => reject(request.error)
    })
    expect(stored?.name).toBe('Orphan')
  })

  it('migrates legacy payloads missing the version and new fields', () => {
    const migrated = migrateSave({
      id: 'slot_legacy',
      name: 'Legacy',
      lastSaved: 1,
      creatureCount: 0,
      creatures: undefined,
      plants: undefined,
      timeOfDay: undefined,
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.mapSizeMultiplier).toBe(1)
    expect(migrated.creatures).toEqual([])
    expect(migrated.plants).toEqual([])
    expect(migrated.timeOfDay).toBe(0.1)
    expect(migrated.weather).toBe('CLEAR')
    expect(migrated.journal).toEqual([])
    expect(migrated.lineage).toEqual([])
    expect(migrated.clans).toEqual([])
  })

  it('drops unusable entity records on load instead of crashing the simulation', () => {
    const migrated = migrateSave({
      id: 'slot_bad', name: 'Bad', lastSaved: 1, creatureCount: 2,
      creatures: [
        { id: 'broken', x: 1, y: 1 }, // no baseStats: would throw in LifeSystem
        createMockCreature({ id: 'good' }),
      ],
      plants: [{ id: 'p1', x: 1, y: 1 }],
      timeOfDay: 0.2, weather: 'CLEAR', totalTime: 1,
    } as any)

    expect(migrated.creatures.map((c) => c.id)).toEqual(['good'])
    expect(migrated.creatureCount).toBe(1)
    expect(migrated.plants).toHaveLength(1)
  })

  it('repairs creature skills from imported saves', () => {
    const creature = createMockCreature({ id: 'skilled' })
    creature.skills = { BUILDER: -5, MINER: Number.NaN, FORAGER: 3 }

    const migrated = migrateSave({
      id: 'slot_skills', name: 'Skills', lastSaved: 1, creatureCount: 1,
      creatures: [creature], plants: [], timeOfDay: 0.2, weather: 'CLEAR', totalTime: 1,
    } as any)

    expect(migrated.creatures[0].skills).toEqual({ FORAGER: 3 })
  })

  it('upgrades a v2 payload with empty story data', () => {
    const migrated = migrateSave({
      id: 'slot_v2', name: 'V2', lastSaved: 1, creatureCount: 0,
      version: 2, creatures: [], plants: [], timeOfDay: 0.2, weather: 'RAIN', totalTime: 5,
    })
    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.journal).toEqual([])
    expect(migrated.lineage).toEqual([])
  })

  it('round-trips the journal and lineage', async () => {
    const world = createMockWorld()
    world.journal = [{ t: 3, type: 'KILL', textKey: 'kill', data: { predator: 'A', prey: 'B' } }]
    world.lineage = [{
      id: 'a', parentId: null, name: 'A', generation: 1, diet: 'HERBIVORE',
      movement: 'CRAWLER', size: 'MEDIUM', hueShift: 0, bornAt: 0,
    }]

    await saveGame('slot_story', world, 'Story Ecosystem')
    const loaded = await loadGame('slot_story')
    expect(loaded?.journal).toEqual(world.journal)
    expect(loaded?.lineage).toEqual(world.lineage)
  })

  it('round-trips clans and creature knowledge', async () => {
    const world = createMockWorld()
    world.clans = [
      { id: 'clan-a', name: 'Ember Kin', color: '#FF6B9E', foundedAt: 3, culture: 12.5, discovered: ['FORAGING'], stockpile: { wood: 7, stone: 2 }, devotion: 42, tradition: 'WARLIKE' as const },
      { id: 'clan-b', name: 'Moss Folk', color: '#00D8A1', foundedAt: 9, extinctAt: 42, culture: 0, discovered: [], stockpile: { wood: 0, stone: 0 }, devotion: 0, tradition: 'PEACEFUL' as const },
    ]
    world.creatures = [createMockCreature({
      id: 'c1', clanId: 'clan-a', knowledge: ['FORAGING', 'FIRE'],
      skills: { BUILDER: 12, FORAGER: 4 },
    })]
    world.devotion = { faith: 9, fear: 4 }
    world.relations = [{ a: 'clan-a', b: 'clan-b', value: -20 }]
    world.powers = ['kind-hands']

    await saveGame('slot_clans', world, 'Clans')
    const loaded = await loadGame('slot_clans')

    expect(loaded?.clans).toEqual(world.clans)
    expect(loaded?.creatures[0].knowledge).toEqual(['FORAGING', 'FIRE'])
    expect(loaded?.creatures[0].skills).toEqual({ BUILDER: 12, FORAGER: 4 })
    expect(loaded?.devotion).toEqual({ faith: 9, fear: 4 })
    expect(loaded?.powers).toEqual(['kind-hands'])
    expect(loaded?.relations).toEqual(world.relations)
  })

  it('round-trips structures', async () => {
    const world = createMockWorld()
    world.structures = [{
      id: 's1', type: 'NEST', x: 100, y: 200, clanId: 'clan-a',
      health: 120, maxHealth: 120, progress: 1, wood: 4, builtAt: 7,
    }]

    await saveGame('slot_structures', world, 'Structures')
    const loaded = await loadGame('slot_structures')

    expect(loaded?.structures).toEqual(world.structures)
  })

  it('upgrades a v6 payload with empty clan stockpiles', () => {
    const migrated = migrateSave({
      id: 'slot_v6', name: 'V6', lastSaved: 1, creatureCount: 0,
      version: 6, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [{ id: 'a', name: 'A', color: '#fff', foundedAt: 1 }],
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.clans?.[0].stockpile).toEqual({ wood: 0, stone: 0 })
  })

  it('folds per-clan faith into the devotion pool on upgrade', () => {
    const migrated = migrateSave({
      id: 'slot_v8', name: 'V8', lastSaved: 1, creatureCount: 0,
      version: 8, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [
        { id: 'a', name: 'A', color: '#fff', foundedAt: 1, faith: 6 },
        { id: 'b', name: 'B', color: '#fff', foundedAt: 1, faith: 4 },
      ],
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.devotion).toEqual({ faith: 10, fear: 0 })
    expect(migrated.clans?.[0]).not.toHaveProperty('faith')
  })

  it('upgrades a v9 payload with no relations', () => {
    const migrated = migrateSave({
      id: 'slot_v9', name: 'V9', lastSaved: 1, creatureCount: 0,
      version: 9, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      devotion: { faith: 3, fear: 1 },
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.relations).toEqual([])
    expect(migrated.devotion).toEqual({ faith: 3, fear: 1 })
  })

  it('normalizes imported relations', () => {
    const migrated = migrateSave({
      id: 'slot_rel', name: 'Rel', lastSaved: 1, creatureCount: 0,
      version: 10, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      relations: [
        { a: 'b', b: 'a', value: 500 },
        { a: 'a', b: 'b', value: 10 },
        { a: 'a', b: 'a', value: 5 },
        { a: 'a', b: 'c', value: 'lots' },
        null,
      ],
    } as any)

    expect(migrated.relations).toEqual([{ a: 'a', b: 'b', value: 100 }])
  })

  it('upgrades a v12 payload with no powers and drops malformed ones', () => {
    const upgraded = migrateSave({
      id: 'slot_v12', name: 'V12', lastSaved: 1, creatureCount: 0,
      version: 12, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
    } as any)
    expect(upgraded.version).toBe(SAVE_VERSION)
    expect(upgraded.powers).toEqual([])

    const junk = migrateSave({
      id: 'slot_powers', name: 'Powers', lastSaved: 1, creatureCount: 0,
      version: 13, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      powers: ['kind-hands', 42, null],
    } as any)
    expect(junk.powers).toEqual(['kind-hands'])
  })

  it('repairs malformed devotion', () => {
    const migrated = migrateSave({
      id: 'slot_dev', name: 'Dev', lastSaved: 1, creatureCount: 0,
      version: 9, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      devotion: { faith: -2, fear: 'lots' },
    } as any)

    expect(migrated.devotion).toEqual({ faith: 0, fear: 0 })
  })

  it('repairs malformed clan resources instead of dropping the clan', () => {
    const migrated = migrateSave({
      id: 'slot_stock', name: 'Stock', lastSaved: 1, creatureCount: 0,
      version: 8, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [
        { id: 'a', name: 'A', color: '#fff', foundedAt: 1, stockpile: { wood: -3, stone: 'lots' }, devotion: 'pious' },
        { id: 'b', name: 'B', color: '#fff', foundedAt: 1, stockpile: { wood: 4, stone: 2 }, devotion: 150 },
      ],
    } as any)

    expect(migrated.clans?.map((clan) => clan.stockpile)).toEqual([
      { wood: 0, stone: 0 },
      { wood: 4, stone: 2 },
    ])
    expect(migrated.clans?.map((clan) => clan.devotion)).toEqual([0, 100])
  })

  it('upgrades a v10 payload with zero devotion', () => {
    const migrated = migrateSave({
      id: 'slot_v10', name: 'V10', lastSaved: 1, creatureCount: 0,
      version: 10, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      relations: [{ a: 'a', b: 'b', value: 12 }],
      clans: [{ id: 'a', name: 'A', color: '#fff', foundedAt: 1 }],
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.clans?.[0].devotion).toBe(0)
    expect(migrated.relations).toEqual([{ a: 'a', b: 'b', value: 12 }])
  })

  it('upgrades a v5 payload with no structures', () => {
    const migrated = migrateSave({
      id: 'slot_v5', name: 'V5', lastSaved: 1, creatureCount: 0,
      version: 5, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.structures).toEqual([])
  })

  it('drops malformed structures from imported saves', () => {
    const migrated = migrateSave({
      id: 'slot_bad', name: 'Bad', lastSaved: 1, creatureCount: 0,
      version: 6, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      structures: [
        { id: 'ok', type: 'NEST', x: 1, y: 2, clanId: 'c', health: 1, maxHealth: 1, progress: 1, wood: 0 },
        { id: 42, type: 'NEST' },
        { id: 'castle', type: 'CASTLE', x: 0, y: 0, clanId: 'c', health: 1, maxHealth: 1, progress: 1, wood: 0 },
        null,
      ],
    } as any)

    expect(migrated.structures?.map((structure) => structure.id)).toEqual(['ok'])
  })

  it('upgrades a v4 payload with empty culture fields', () => {
    const migrated = migrateSave({
      id: 'slot_v4', name: 'V4', lastSaved: 1, creatureCount: 0,
      version: 4, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [{ id: 'a', name: 'A', color: '#fff', foundedAt: 1 }],
    } as any)

    expect(migrated.version).toBe(SAVE_VERSION)
    expect(migrated.clans?.[0]).toMatchObject({ culture: 0, discovered: [] })
  })

  it('drops malformed clan data from imported saves', () => {
    const migrated = migrateSave({
      id: 'slot_bad', name: 'Bad', lastSaved: 1, creatureCount: 0,
      version: 4, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [
        { id: 'ok', name: 'Fine', color: '#fff', foundedAt: 1 },
        { id: 'no-name', color: '#fff', foundedAt: 1 },
        { id: 'bad-time', name: 'Nope', color: '#fff', foundedAt: 'soon' },
        null,
      ],
    } as any)

    expect(migrated.clans?.map((clan) => clan.id)).toEqual(['ok'])
  })

  it('round-trips capped journal and lineage buffers', async () => {
    const world = createMockWorld()
    world.journal = Array.from({ length: 200 }, (_, i) => ({
      t: i, type: 'WEATHER' as const, textKey: 'weather', data: { weather: 'rain' },
    }))
    world.lineage = Array.from({ length: 500 }, (_, i) => ({
      id: `c${i}`, parentId: null, name: 'X', generation: 1, diet: 'HERBIVORE' as const,
      movement: 'CRAWLER' as const, size: 'MEDIUM' as const, hueShift: 0, bornAt: 0,
    }))

    await saveGame('slot_caps', world, 'Caps')
    const loaded = await loadGame('slot_caps')
    expect(loaded?.journal).toHaveLength(200)
    expect(loaded?.lineage).toHaveLength(500)
  })

  it('drops malformed journal and lineage data from imported saves', () => {
    const migrated = migrateSave({
      id: 'slot_bad', name: 'Bad', lastSaved: 1, creatureCount: 0,
      version: 3, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      journal: [
        { t: 1, type: 'KILL', textKey: 'kill' },
        'not an entry',
        { type: 'KILL', textKey: 'kill' }, // missing time
        { t: 2, type: 'KILL' },             // missing template key
      ],
      lineage: [
        { id: 'a', parentId: null, name: 'A', generation: 1 },
        { id: 42, name: 'broken' },
        null,
      ],
    } as any)

    expect(migrated.journal).toHaveLength(1)
    expect(migrated.lineage).toHaveLength(1)
  })

  it('treats non-array story data as empty', () => {
    const migrated = migrateSave({
      id: 'slot_junk', name: 'Junk', lastSaved: 1, creatureCount: 0,
      version: 3, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      journal: 'nope',
      lineage: 42,
    } as any)
    expect(migrated.journal).toEqual([])
    expect(migrated.lineage).toEqual([])
  })

  it('safely hydrates legacy save payloads missing new properties', async () => {
    const legacyState = {
      timeOfDay: 0.5,
      creatures: [],
      plants: []
      // MISSING analytics!
      // MISSING scratchpad!
    } as any

    await saveGame('slot_1', legacyState, 'Legacy Ecosystem')

    const save = await loadGame('slot_1')
    
    // The loadGame itself just parses it.
    // We expect loadGame to at least return an object, but we also expect it to not crash.
    expect(save).toBeDefined()
    expect(save?.timeOfDay).toBe(0.5)
    
    // In our implementation, TitleScreen does: `save.creatures || []`
    // We fed it an empty array to prevent saveGame from crashing during test setup.
    expect(save?.creatures).toEqual([])
  })

  it('saves and loads a complete modern world state', async () => {
    const world = createMockWorld()
    
    await saveGame('slot_2', world, 'Modern Ecosystem')
    
    const loaded = await loadGame('slot_2')
    expect(loaded).toBeDefined()
    expect(loaded?.creatures.length).toBe(0)
    expect(loaded?.plants.length).toBe(0)
    expect(loaded?.timeOfDay).toBe(0.1)
  })

  it('correctly serializes and deserializes the terrain Uint8Array', async () => {
    const world = createMockWorld()
    world.scratchpad.terrain = new Uint8Array([0, 1, 2, 3])
    
    await saveGame('slot_3', world, 'Terrain Ecosystem')
    
    const loaded = await loadGame('slot_3')
    expect(loaded).toBeDefined()
    expect(loaded?.terrain?.length).toBe(4)
    expect(loaded?.terrain?.[2]).toBe(2)
  })

  it('exports a slot and re-imports it, rebuilding the terrain typed array', async () => {
    const world = createMockWorld()
    world.scratchpad.terrain = new Uint8Array([0, 1, 2, 3])
    world.timeOfDay = 0.42
    await saveGame('slot_export', world, 'Export Me')

    const blob = await exportSave('slot_export')
    expect(blob).not.toBeNull()
    const json = await blob!.text()

    // JSON stores terrain as an index-keyed object; the parser restores it.
    expect(parseImportedSave(json).terrain).toBeInstanceOf(Uint8Array)

    await importSave('slot_imported', json)

    const imported = await loadGame('slot_imported')
    expect(imported?.id).toBe('slot_imported')
    expect(imported?.timeOfDay).toBe(0.42)
    expect(Array.from(imported!.terrain!)).toEqual([0, 1, 2, 3])
  })

  it('returns null when exporting an empty slot', async () => {
    expect(await exportSave('slot_missing')).toBeNull()
  })

  it('rejects files that are not Darwin\'s Canvas saves', () => {
    expect(() => parseImportedSave('not json')).toThrow(/not valid JSON/)
    expect(() => parseImportedSave('{"foo":1}')).toThrow(/not a Darwin/)
    expect(() => parseImportedSave(JSON.stringify({
      creatures: [{ id: 'x', x: 'NaN', y: 0 }],
      plants: [],
    }))).toThrow(/invalid creature/)
  })

  it('rejects imports with unsupported world dimensions', () => {
    expect(() => parseImportedSave(JSON.stringify({
      creatures: [], plants: [], worldWidth: 1e9, worldHeight: 1000,
    }))).toThrow(/unsupported world size/)
  })

  it('rejects imports whose terrain does not match its dimensions', () => {
    expect(() => parseImportedSave(JSON.stringify({
      creatures: [], plants: [],
      terrain: [1, 2, 3, 4], terrainWidth: 3, terrainHeight: 3,
    }))).toThrow(/invalid terrain/)
  })

  it('rejects imports over the entity cap', () => {
    const creatures = Array.from({ length: 5001 }, (_, i) => ({ id: `c${i}`, x: 0, y: 0 }))
    expect(() => parseImportedSave(JSON.stringify({ creatures, plants: [] }))).toThrow(/too large/)
  })

  it('requests persistent storage when the database opens', async () => {
    const persist = vi.fn().mockResolvedValue(true)
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persist } })

    await closeSaveDB()
    await loadGame('slot_persist_probe')

    expect(persist).toHaveBeenCalled()
  })

  it('lists saves from the metadata mirror', async () => {
    await saveGame('slot_meta_list', createMockWorld(), 'Metadata Ecosystem')

    const saves = await listSaves()

    const entry = saves.find((s) => s.id === 'slot_meta_list')
    expect(entry).toMatchObject({ name: 'Metadata Ecosystem' })
  })

  it('rejects with an actionable error when the database open is blocked', async () => {
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => request.onblocked?.())
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      // Without onblocked handling this promise never settles and every save hangs.
      await expect(fresh.listSaves()).rejects.toThrow(/blocked by another tab/)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects when the database open request itself fails', async () => {
    const request: any = { error: new Error('quota exceeded') }
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => request.onerror?.())
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.loadGame('slot_open_error')).rejects.toThrow('quota exceeded')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('closes a connection that succeeds after the open was reported blocked', async () => {
    const close = vi.fn()
    const request: any = { result: { close } }
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => {
          request.onblocked?.()
          // A late success must not leak the connection the caller rejected.
          request.onsuccess?.()
        })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.loadGame('slot_late_open')).rejects.toThrow(/blocked by another tab/)
      expect(close).toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('closes the cached connection when another tab upgrades the database', async () => {
    await loadGame('slot_version_probe')

    const upgrade = indexedDB.open('darwins-canvas-saves', 3)
    await new Promise<void>((resolve, reject) => {
      upgrade.onsuccess = () => { upgrade.result.close(); resolve() }
      upgrade.onerror = () => reject(upgrade.error)
      // If the cached connection were not closed, the upgrade would block here.
      upgrade.onblocked = () => reject(new Error('cached connection was not closed'))
    })
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('darwins-canvas-saves')
      request.onsuccess = () => resolve()
      request.onerror = () => resolve()
      request.onblocked = () => resolve()
    })

    // The versionchange handler dropped the cached promise, so this reopens.
    expect(await loadGame('slot_version_probe')).toBeNull()
  })

  it('rejects a save when the write transaction errors or aborts', async () => {
    let mode: 'error' | 'abort' = 'error'
    const tx: any = { objectStore: () => ({ put: vi.fn() }), error: new Error('write failed') }
    const db: any = {
      close: vi.fn(),
      transaction: () => {
        queueMicrotask(() => {
          if (mode === 'error') tx.onerror?.()
          else tx.onabort?.()
        })
        return tx
      },
    }
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.() })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.saveGame('slot_tx_error', createMockWorld(), 'X')).rejects.toThrow('write failed')

      mode = 'abort'
      tx.error = null
      await expect(fresh.saveGame('slot_tx_abort', createMockWorld(), 'X')).rejects.toThrow(/aborted/)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects a load when the read request fails', async () => {
    const get: any = { error: new Error('read failed') }
    const db: any = {
      close: vi.fn(),
      transaction: () => ({
        objectStore: () => ({
          get: () => { queueMicrotask(() => get.onerror?.()); return get },
        }),
      }),
    }
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.() })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.loadGame('slot_read_error')).rejects.toThrow('read failed')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects listing saves when reading the metadata store fails', async () => {
    const getAll: any = { error: new Error('metadata read failed') }
    const db: any = {
      close: vi.fn(),
      transaction: () => ({
        objectStore: () => ({
          getAll: () => { queueMicrotask(() => getAll.onerror?.()); return getAll },
        }),
      }),
    }
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.() })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.listSaves()).rejects.toThrow('metadata read failed')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects listing saves when reading the slot keys fails', async () => {
    const meta: any = { result: [] }
    const keys: any = { error: new Error('keys read failed') }
    const db: any = {
      close: vi.fn(),
      transaction: () => ({
        objectStore: () => ({
          getAll: () => { queueMicrotask(() => meta.onsuccess?.()); return meta },
          getAllKeys: () => { queueMicrotask(() => keys.onerror?.()); return keys },
        }),
      }),
    }
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.() })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.listSaves()).rejects.toThrow('keys read failed')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('still lists a backfilled slot when the metadata mirror write fails', async () => {
    const meta: any = { result: [] }
    const keys: any = { result: ['slot_orphan_write'] }
    const save = {
      id: 'slot_orphan_write', name: 'Orphan', lastSaved: 7, creatureCount: 0,
      version: 3, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
    }
    const get: any = { result: save }
    const db: any = {
      close: vi.fn(),
      transaction: (names: string | string[], mode?: string) => {
        if (mode === 'readwrite') {
          const tx: any = { objectStore: () => ({ put: vi.fn() }) }
          // Best effort: a failed mirror write resolves and is retried next time.
          queueMicrotask(() => tx.onerror?.())
          return tx
        }
        if (Array.isArray(names) ? names[0] === 'slot_meta' : names === 'slot_meta') {
          return { objectStore: () => ({ getAll: () => { queueMicrotask(() => meta.onsuccess?.()); return meta } }) }
        }
        return {
          objectStore: () => ({
            getAllKeys: () => { queueMicrotask(() => keys.onsuccess?.()); return keys },
            get: () => { queueMicrotask(() => get.onsuccess?.()); return get },
          }),
        }
      },
    }
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.() })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      expect(await fresh.listSaves()).toEqual([
        { id: 'slot_orphan_write', name: 'Orphan', lastSaved: 7, creatureCount: 0 },
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects a delete when the transaction errors or aborts', async () => {
    let mode: 'error' | 'abort' = 'error'
    const tx: any = { objectStore: () => ({ delete: vi.fn() }), error: new Error('delete failed') }
    const db: any = {
      close: vi.fn(),
      transaction: () => {
        queueMicrotask(() => {
          if (mode === 'error') tx.onerror?.()
          else tx.onabort?.()
        })
        return tx
      },
    }
    const request: any = {}
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.() })
        return request
      }),
    })
    vi.resetModules()
    try {
      const fresh = await import('./saveSystem')
      await expect(fresh.deleteGame('slot_delete_error')).rejects.toThrow('delete failed')

      mode = 'abort'
      tx.error = null
      await expect(fresh.deleteGame('slot_delete_abort')).rejects.toThrow(/aborted/)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('closes cleanly when there is no open connection to close', async () => {
    await closeSaveDB()
    await expect(closeSaveDB()).resolves.toBeUndefined()
  })

  it('treats unusable terrain payloads as absent', () => {
    expect(parseImportedSave(JSON.stringify({ creatures: [], plants: [], terrain: 'junk' })).terrain).toBeUndefined()
    expect(parseImportedSave(JSON.stringify({ creatures: [], plants: [], terrain: {} })).terrain).toBeUndefined()
  })

  it('rejects parsed JSON that is not an object', () => {
    expect(() => parseImportedSave('null')).toThrow(/not a Darwin/)
    expect(() => parseImportedSave('42')).toThrow(/not a Darwin/)
  })

  it('rejects imported creatures that are not objects', () => {
    expect(() => parseImportedSave(JSON.stringify({ creatures: [null], plants: [] }))).toThrow(/invalid creature/)
  })

  it('treats non-array entity data as empty and accepts lineage without a parent', () => {
    const migrated = migrateSave({
      id: 'slot_junk_entities', name: 'Junk', lastSaved: 1, creatureCount: 0,
      version: 3, creatures: 'nope', plants: 42, timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      lineage: [{ id: 'root', name: 'Root', generation: 1 }],
    } as any)
    expect(migrated.creatures).toEqual([])
    expect(migrated.plants).toEqual([])
    expect(migrated.lineage).toHaveLength(1)
  })

  it('names imported saves when the file carries no usable name', async () => {
    await importSave('slot_unnamed', JSON.stringify({ creatures: [], plants: [], name: 42 }))
    expect((await loadGame('slot_unnamed'))?.name).toBe('Imported Ecosystem')

    await importSave('slot_blank_name', JSON.stringify({ creatures: [], plants: [], name: '   ' }))
    expect((await loadGame('slot_blank_name'))?.name).toBe('Imported Ecosystem')

    await importSave('slot_long_name', JSON.stringify({ creatures: [], plants: [], name: 'x'.repeat(80) }))
    expect((await loadGame('slot_long_name'))?.name).toHaveLength(60)
  })

  it('drops malformed plants and journal entries on load', () => {
    const migrated = migrateSave({
      id: 'slot_junk_plants', name: 'Junk Plants', lastSaved: 1, creatureCount: 0,
      version: 13, creatures: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      plants: [
        { id: 'ok', x: 1, y: 2 },
        { id: 'no-pos' },
        null,
      ],
      journal: [
        { t: 1, type: 'KILL', textKey: 'kill' },
        { t: 2, type: 'KILL' },
        { t: 'soon', type: 'KILL', textKey: 'kill' },
        null,
      ],
    } as any)

    expect(migrated.plants?.map((plant) => plant.id)).toEqual(['ok'])
    expect(migrated.journal).toHaveLength(1)
  })

  it('drops clan and lineage records with malformed fields', () => {
    const migrated = migrateSave({
      id: 'slot_junk_story', name: 'Junk Story', lastSaved: 1, creatureCount: 0,
      version: 13, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [
        { id: 'ok', name: 'Fine', color: '#fff', foundedAt: 1 },
        { id: 'bad-meme', name: 'Bad', color: '#fff', foundedAt: 1, discovered: ['ok', 42] },
        { id: 'bad-culture', name: 'Bad', color: '#fff', foundedAt: 1, culture: 'lots' },
      ],
      lineage: [
        { id: 'root', parentId: null, name: 'Root', generation: 1 },
        { id: 'bad-parent', parentId: 42, name: 'Bad', generation: 1 },
      ],
    } as any)

    expect(migrated.clans?.map((clan) => clan.id)).toEqual(['ok'])
    expect(migrated.lineage?.map((node) => node.id)).toEqual(['root'])
  })

  it('carries only finite clan faith into the devotion pool', () => {
    const migrated = migrateSave({
      id: 'slot_faith', name: 'Faith', lastSaved: 1, creatureCount: 0,
      version: 8, creatures: [], plants: [], timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      clans: [
        { id: 'a', name: 'A', color: '#fff', foundedAt: 1, faith: 4 },
        { id: 'b', name: 'B', color: '#fff', foundedAt: 1 },
        { id: 'c', name: 'C', color: '#fff', foundedAt: 1, faith: Infinity },
      ],
    } as any)

    expect(migrated.devotion).toEqual({ faith: 4, fear: 0 })
  })

  it('loads every historical save version and keeps its content', () => {
    for (let version = 1; version <= SAVE_VERSION; version++) {
      const migrated = migrateSave({
        id: `slot_v${version}`, name: `V${version}`, lastSaved: 1, creatureCount: 1,
        version, creatures: [createMockCreature({ id: 'legacy-creature' })], plants: [],
      } as any)

      expect(migrated.version, `v${version} migrates to the current version`).toBe(SAVE_VERSION)
      expect(migrated.creatures.map((creature) => creature.id), `v${version} keeps its creature`).toEqual(['legacy-creature'])
      for (const field of ['plants', 'journal', 'lineage', 'clans', 'structures', 'relations', 'powers'] as const) {
        expect(Array.isArray(migrated[field]), `v${version}: ${field} is an array`).toBe(true)
      }
      expect(migrated.devotion, `v${version}: devotion pool exists`).toEqual({ faith: 0, fear: 0 })
    }
  })
})

describe('saveSystem hardening', () => {
  const readMeta = async (slotId: string) => new Promise<{ name?: string } | undefined>((resolve, reject) => {
    const request = indexedDB.open('darwins-canvas-saves');
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('slot_meta', 'readonly');
      const get = tx.objectStore('slot_meta').get(slotId);
      get.onsuccess = () => { db.close(); resolve(get.result as { name?: string } | undefined); };
      get.onerror = () => { db.close(); reject(get.error); };
    };
    request.onerror = () => reject(request.error);
  });

  it('mirrors save metadata into the metadata store', async () => {
    await saveGame('slot_mirror', createMockWorld(), 'Mirrored');

    expect((await readMeta('slot_mirror'))?.name).toBe('Mirrored');
  });

  it('closes the cached connection and reopens transparently', async () => {
    await closeSaveDB(); // nothing open
    await saveGame('slot_close', createMockWorld(), 'Close me');

    await closeSaveDB();

    expect(await loadGame('slot_close')).not.toBeNull();
  });

  it('rejects malformed imports', () => {
    expect(() => parseImportedSave('not json')).toThrow('not valid JSON');
    expect(() => parseImportedSave('null')).toThrow("not a Darwin's Canvas save");
    expect(() => parseImportedSave('{"creatures":[]}')).toThrow("not a Darwin's Canvas save");
    expect(() => parseImportedSave(JSON.stringify({ creatures: [{}], plants: [] }))).toThrow('invalid creature data');
  });

  it('bounds what an imported file can allocate', () => {
    const creature = { id: 'c', x: 1, y: 1 };
    expect(() => parseImportedSave(JSON.stringify({ creatures: Array.from({ length: 5001 }, () => creature), plants: [] })))
      .toThrow('too large');
    expect(() => parseImportedSave(JSON.stringify({ creatures: [], plants: Array.from({ length: 5001 }, () => ({})) })))
      .toThrow('too large');
  });

  it('rejects unsupported world dimensions on import', () => {
    for (const dims of [{ worldWidth: 100 }, { worldHeight: 30000 }, { worldWidth: 'wide' }, { worldWidth: Number.NaN }]) {
      expect(() => parseImportedSave(JSON.stringify({ creatures: [], plants: [], ...dims })))
        .toThrow('unsupported world size');
    }
    // Missing dimensions are legacy and allowed.
    expect(() => parseImportedSave(JSON.stringify({ creatures: [], plants: [] }))).not.toThrow();
  });

  it('normalizes terrain on import and rejects contradictory dimensions', () => {
    const base = { creatures: [], plants: [] };

    const asObject = parseImportedSave(JSON.stringify({ ...base, terrain: { 0: 1, 1: 2 } }));
    expect(asObject.terrain).toBeInstanceOf(Uint8Array);
    expect(Array.from(asObject.terrain!)).toEqual([1, 2]);

    const asArray = parseImportedSave(JSON.stringify({ ...base, terrain: [3, 4] }));
    expect(Array.from(asArray.terrain!)).toEqual([3, 4]);

    expect(() => parseImportedSave(JSON.stringify({ ...base, terrain: [1, 2, 3], terrainWidth: 2, terrainHeight: 2 })))
      .toThrow('invalid terrain');
  });

  it('accepts matching terrain dimensions and legacy terrain without them', () => {
    const base = { creatures: [], plants: [] };

    expect(() => parseImportedSave(JSON.stringify({ ...base, terrain: [1, 2, 3, 4], terrainWidth: 2, terrainHeight: 2 })))
      .not.toThrow();
    // One saved dimension is legacy: the loader falls back for the other.
    expect(() => parseImportedSave(JSON.stringify({ ...base, terrain: [1, 2, 3], terrainWidth: 3 })))
      .not.toThrow();
  });

  it('treats a terrain object with non-numeric values as absent', () => {
    const parsed = parseImportedSave(JSON.stringify({ creatures: [], plants: [], terrain: { 0: 1, 1: 'x' } }));
    expect(parsed.terrain).toBeUndefined();
  });

  it('accepts the exact world dimension limits', () => {
    for (const dimension of [500, 20000]) {
      expect(() => parseImportedSave(JSON.stringify({
        creatures: [], plants: [], worldWidth: dimension, worldHeight: dimension,
      }))).not.toThrow();
    }
  });

  it('requires a string creature id', () => {
    expect(() => parseImportedSave(JSON.stringify({ creatures: [{ id: 5, x: 1, y: 2 }], plants: [] })))
      .toThrow('invalid creature data');
  });

  it('trims an imported name', async () => {
    await importSave('slot_trimmed', JSON.stringify({ creatures: [], plants: [], name: '  Padded  ' }));
    expect((await loadGame('slot_trimmed'))?.name).toBe('Padded');
  });

  it('marks exports with the app and export version', async () => {
    await saveGame('slot_marker', createMockWorld(), 'Marker');

    const blob = await exportSave('slot_marker');
    const payload = JSON.parse(await blob!.text());

    expect(payload.app).toBe('darwins-canvas');
    expect(payload.exportVersion).toBe(1);
  });

  it('writes empty story arrays for a world that has none', async () => {
    await saveGame('slot_defaults', createMockWorld(), 'Defaults');

    const raw = await readRawSlot('slot_defaults');

    expect(raw.journal).toEqual([]);
    expect(raw.lineage).toEqual([]);
    expect(raw.clans).toEqual([]);
    expect(raw.structures).toEqual([]);
    expect(raw.relations).toEqual([]);
    expect(raw.powers).toEqual([]);
  });

  it('accepts a minimal save with no optional fields', () => {
    const parsed = parseImportedSave(JSON.stringify({ creatures: [], plants: [] }));

    expect(parsed.terrain).toBeUndefined();
    expect(parsed.creatures).toEqual([]);
  });

  it('accepts entity counts exactly at the import cap', () => {
    const creatures = Array.from({ length: 5000 }, (_, i) => ({ id: `c${i}`, x: 0, y: 0 }));
    expect(() => parseImportedSave(JSON.stringify({ creatures, plants: [] }))).not.toThrow();

    const plants = Array.from({ length: 5000 }, (_, i) => ({ id: `p${i}`, x: 0, y: 0 }));
    expect(parseImportedSave(JSON.stringify({ creatures: [], plants })).plants).toHaveLength(5000);

    expect(() => parseImportedSave(JSON.stringify({ creatures: [], plants: [...plants, { id: 'p5000', x: 0, y: 0 }] })))
      .toThrow(/too large/);
  });

  it('checks world dimensions at their exact boundaries', () => {
    const save = (worldWidth: unknown) => JSON.stringify({ creatures: [], plants: [], worldWidth, worldHeight: 1000 });

    expect(() => parseImportedSave(save(499))).toThrow(/unsupported world size/);
    expect(() => parseImportedSave(save(20001))).toThrow(/unsupported world size/);
    expect(() => parseImportedSave(save('1000'))).toThrow(/unsupported world size/);
    expect(parseImportedSave(save(500)).creatures).toEqual([]);
    expect(parseImportedSave(save(20000)).creatures).toEqual([]);
  });
});
