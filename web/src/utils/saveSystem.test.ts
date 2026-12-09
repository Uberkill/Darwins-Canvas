import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { loadGame, saveGame, migrateSave, SAVE_VERSION, exportSave, importSave, parseImportedSave } from './saveSystem'
import { createMockWorld } from '../test/factories'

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
})
