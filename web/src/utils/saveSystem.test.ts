import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { loadGame, saveGame, migrateSave, SAVE_VERSION } from './saveSystem'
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
})
