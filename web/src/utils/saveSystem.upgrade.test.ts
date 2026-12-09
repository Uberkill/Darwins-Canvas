import { describe, it, expect } from 'vitest'
import 'fake-indexeddb/auto'
import { createMockCreature } from '../test/factories'

/**
 * Creates the save database exactly as v1 of the app left it: only the slots
 * store, no metadata mirror.
 */
function seedV1Database(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('darwins-canvas-saves', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('slots', { keyPath: 'id' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('slots', 'readwrite')
      tx.objectStore('slots').put({
        id: 'slot_legacy', name: 'Legacy World', lastSaved: 42, creatureCount: 3,
        creatures: [createMockCreature({ id: 'legacy_creature' })], plants: [],
        timeOfDay: 0.1, weather: 'CLEAR', totalTime: 0,
      })
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
  })
}

describe('saveSystem database upgrade', () => {
  it('backfills metadata for saves written before the metadata store existed', async () => {
    await seedV1Database()
    // Import after seeding so the module opens the v1 database and upgrades it.
    const { listSaves } = await import('./saveSystem')

    const saves = await listSaves()

    expect(saves).toHaveLength(1)
    expect(saves[0]).toMatchObject({ id: 'slot_legacy', name: 'Legacy World', creatureCount: 1 })
  })
})
