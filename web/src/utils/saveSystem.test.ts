import { describe, it, expect, beforeEach, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { loadGame, saveGame, migrateSave, SAVE_VERSION, exportSave, importSave, parseImportedSave, closeSaveDB, listSaves, deleteGame } from './saveSystem'
import { createMockWorld, createMockCreature } from '../test/factories'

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

  it('backfills metadata for slots written before the metadata store existed', async () => {
    await saveGame('slot_orphan', createMockWorld(), 'Orphan')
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
})
