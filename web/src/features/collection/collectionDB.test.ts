import { describe, it, expect, beforeEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { saveToCollection, getCollectionMetadata, getCollectionBlob, getCollectionThumbnail, deleteFromCollection, getCollectionDB, closeCollectionDB, updateUserNotes, MAX_COLLECTION_ENTRIES, CollectionFullError, getRewards, saveRewards, getScenarioBestScores, saveScenarioBestScores } from './collectionDB';

describe('collectionDB', () => {
  beforeEach(async () => {
    // Clear the DB before each test
    const db = await getCollectionDB();
    return new Promise((resolve) => {
      const tx = db.transaction(['collection_meta', 'collection_blobs', 'collection_thumbnails'], 'readwrite');
      tx.objectStore('collection_meta').clear();
      tx.objectStore('collection_blobs').clear();
      tx.objectStore('collection_thumbnails').clear();
      tx.oncomplete = () => resolve(undefined);
    });
  });

  it('saves and retrieves metadata and blob correctly', async () => {
    const mockCreature = {
      name: 'TestCreature',
      size: 'MEDIUM' as const,
      movement: 'CRAWLER' as const,
      diet: 'HERBIVORE' as const,
      drawingData: 'data:image/png;base64,mock',
      decals: [],
    };

    await saveToCollection(mockCreature);

    const meta = await getCollectionMetadata();
    expect(meta.length).toBe(1);
    expect(meta[0].name).toBe('TestCreature');
    expect(meta[0].diet).toBe('HERBIVORE');
    // collect_<epoch>_<9 base36 chars>: the id stays collision-resistant.
    expect(meta[0].id).toMatch(/^collect_\d+_[a-z0-9]{9}$/);

    const id = meta[0].id;
    const blob = await getCollectionBlob(id);
    expect(blob).not.toBeNull();
    expect(blob!.drawingData).toBe('data:image/png;base64,mock');
  });

  it('assigns unique catalog ids when saves race each other', async () => {
    const mockCreature = {
      name: 'Racer',
      size: 'MEDIUM' as const,
      movement: 'CRAWLER' as const,
      diet: 'HERBIVORE' as const,
      drawingData: 'data:image/png;base64,race',
      decals: [],
    };

    await Promise.all([saveToCollection(mockCreature), saveToCollection(mockCreature)]);

    const meta = await getCollectionMetadata();
    expect(meta).toHaveLength(2);
    expect(new Set(meta.map(m => m.catalogId)).size).toBe(2);
  });

  it('never reuses a catalog number after the newest entry is deleted', async () => {    const mockCreature = {
      name: 'Numbered',
      size: 'MEDIUM' as const,
      movement: 'CRAWLER' as const,
      diet: 'HERBIVORE' as const,
      drawingData: 'data:image/png;base64,num',
      decals: [],
    };

    await saveToCollection(mockCreature);
    await saveToCollection(mockCreature);
    let meta = await getCollectionMetadata();
    const highest = Math.max(...meta.map(m => m.catalogId || 0));
    const newest = meta.find(m => m.catalogId === highest)!;
    await deleteFromCollection(newest.id);

    await saveToCollection(mockCreature);

    meta = await getCollectionMetadata();
    // A persisted counter, not max+1: the deleted number is retired forever.
    expect(Math.max(...meta.map(m => m.catalogId || 0))).toBeGreaterThan(highest);
  });

  it('stores and removes the IDLE thumbnail with its entry', async () => {
    const creature = {
      name: 'Thumbed',
      size: 'MEDIUM' as const,
      movement: 'CRAWLER' as const,
      diet: 'HERBIVORE' as const,
      drawingData: 'data:image/png;base64,body',
      bakedSprites: { IDLE: 'data:image/png;base64,idle', SLEEPING: 's', EATING: 'e', FIGHTING: 'f' },
      decals: [],
    };

    await saveToCollection(creature);
    const [meta] = await getCollectionMetadata();
    expect(await getCollectionThumbnail(meta.id)).toBe('data:image/png;base64,idle');

    await deleteFromCollection(meta.id);
    expect(await getCollectionThumbnail(meta.id)).toBeNull();
  });

  it('refuses new captures at the collection cap instead of deleting anything', async () => {
    const db = await getCollectionDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('collection_meta', 'readwrite');
      const store = tx.objectStore('collection_meta');
      for (let i = 0; i < MAX_COLLECTION_ENTRIES; i++) {
        store.put({ id: `seed_${i}`, name: 'Seed', catalogId: i + 1 });
      }
      tx.oncomplete = () => resolve();
    });

    await expect(saveToCollection({
      name: 'Overflow', size: 'MEDIUM', movement: 'CRAWLER', diet: 'HERBIVORE',
      drawingData: 'data:,', decals: [],
    })).rejects.toBeInstanceOf(CollectionFullError);

    // Nothing was retired: the player's collection is untouched.
    expect(await getCollectionMetadata()).toHaveLength(MAX_COLLECTION_ENTRIES);
  });

  it('handles legacy saves gracefully by providing defaults', async () => {
    const mockLegacyCreature = {
      name: 'LegacyCreature',
      size: 'SMALL' as const,
      movement: 'CRAWLER' as const,
      diet: 'HERBIVORE' as const,
      drawingData: 'data:image/png;base64,mock',
      // No kills, no foodEaten, no age
    };

    // Save with no lore provided
    await saveToCollection(mockLegacyCreature);

    const meta = await getCollectionMetadata();
    expect(meta.length).toBe(1);
    expect(meta[0].kills).toBe(0);
    expect(meta[0].foodEaten).toBe(0);
    expect(meta[0].ageAtSave).toBe(0);
    expect(meta[0].loreProfile).toBeUndefined();
  });

  it('deletes from collection correctly', async () => {
    const mockCreature = {
      name: 'ToDelete',
      size: 'SMALL' as const,
      movement: 'PACER' as const,
      diet: 'CARNIVORE' as const,
      drawingData: 'data:image/png;base64,delete',
      decals: [],
    };

    await saveToCollection(mockCreature);
    let meta = await getCollectionMetadata();
    expect(meta.length).toBe(1);
    const id = meta[0].id;

    await deleteFromCollection(id);

    meta = await getCollectionMetadata();
    expect(meta.length).toBe(0);

    const blob = await getCollectionBlob(id);
    expect(blob).toBeNull();
  });

  it('updates the user notes on an existing entry', async () => {
    await saveToCollection({
      name: 'Noted', size: 'MEDIUM', movement: 'CRAWLER', diet: 'HERBIVORE',
      drawingData: 'data:,', decals: [],
    });
    const [meta] = await getCollectionMetadata();

    await updateUserNotes(meta.id, 'My favourite');

    const [updated] = await getCollectionMetadata();
    expect(updated.userNotes).toBe('My favourite');
  });

  it('rejects notes for an entry that no longer exists', async () => {
    await expect(updateUserNotes('missing', 'x')).rejects.toThrow('Record not found');
  });

  it('closes the cached connection and reopens after a failed open request', async () => {
    await getCollectionDB();
    await closeCollectionDB();

    // One transient open failure must not disable the collection for the session.
    const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => { throw new Error('transient') });
    await expect(getCollectionMetadata()).rejects.toThrow('transient');
    open.mockRestore();

    expect(await getCollectionMetadata()).toEqual([]);
  });

  it('numbers legacy collections above their highest catalog id when the counter is missing', async () => {
    const db = await getCollectionDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(['collection_meta', 'collection_progress'], 'readwrite');
      tx.objectStore('collection_meta').put({ id: 'legacy_a', name: 'Legacy A', catalogId: 9, dateSaved: 1 });
      tx.objectStore('collection_meta').put({ id: 'legacy_b', name: 'Legacy B', dateSaved: 2 });
      tx.objectStore('collection_progress').delete('catalog_counter');
      tx.oncomplete = () => resolve();
    });

    await saveToCollection({
      name: 'Numbered', size: 'MEDIUM', movement: 'CRAWLER', diet: 'HERBIVORE',
      drawingData: 'data:,', decals: [],
    });

    const meta = await getCollectionMetadata();
    expect(meta.find((m) => m.name === 'Numbered')?.catalogId).toBe(10);
  });

  it('rejects when the database open request itself fails', async () => {
    const request: any = { error: new Error('quota exceeded') };
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => request.onerror?.());
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.getCollectionMetadata()).rejects.toThrow('quota exceeded');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('closes a connection that succeeds after the open was reported blocked', async () => {
    const close = vi.fn();
    const request: any = { result: { close } };
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => {
          request.onblocked?.();
          // A late success must not leak the connection the caller rejected.
          request.onsuccess?.();
        });
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.getCollectionMetadata()).rejects.toThrow(/blocked by another tab/);
      expect(close).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('closes the cached connection when another tab upgrades the database', async () => {
    await getCollectionDB();

    const upgrade = indexedDB.open('DarwinCollectionDB', 5);
    await new Promise<void>((resolve, reject) => {
      upgrade.onsuccess = () => { upgrade.result.close(); resolve(); };
      upgrade.onerror = () => reject(upgrade.error);
      // If the cached connection were not closed, the upgrade would block here.
      upgrade.onblocked = () => reject(new Error('cached connection was not closed'));
    });
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('DarwinCollectionDB');
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });

    // The versionchange handler dropped the cached promise, so this reopens.
    expect(await getCollectionMetadata()).toEqual([]);
  });

  it('closes cleanly when there is no cached connection', async () => {
    await closeCollectionDB();
    await expect(closeCollectionDB()).resolves.toBeUndefined();
  });

  it('rejects a capture when the catalog counter read fails', async () => {
    const counter: any = { error: new Error('counter read failed') };
    const store = {
      get: () => { queueMicrotask(() => counter.onerror?.()); return counter; },
      getAll: () => ({ result: [] }),
      put: vi.fn(),
    };
    const db: any = { close: vi.fn(), transaction: () => ({ objectStore: () => store }) };
    const request: any = {};
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.saveToCollection({
        name: 'X', size: 'MEDIUM', movement: 'CRAWLER', diet: 'HERBIVORE', drawingData: 'data:,', decals: [],
      })).rejects.toThrow('counter read failed');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects a capture when the existing-entry scan fails', async () => {
    const counter: any = { result: undefined };
    const all: any = { error: new Error('scan failed') };
    const store = {
      get: () => { queueMicrotask(() => counter.onsuccess?.()); return counter; },
      getAll: () => { queueMicrotask(() => all.onerror?.()); return all; },
      put: vi.fn(),
    };
    const db: any = { close: vi.fn(), transaction: () => ({ objectStore: () => store }) };
    const request: any = {};
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.saveToCollection({
        name: 'X', size: 'MEDIUM', movement: 'CRAWLER', diet: 'HERBIVORE', drawingData: 'data:,', decals: [],
      })).rejects.toThrow('scan failed');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects every read when its request fails', async () => {
    const failingRequest = () => {
      const request: any = { error: new Error('read failed') };
      queueMicrotask(() => request.onerror?.());
      return request;
    };
    const db: any = {
      close: vi.fn(),
      transaction: () => ({ objectStore: () => ({ get: failingRequest, getAll: failingRequest }) }),
    };
    const request: any = {};
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.getCollectionMetadata()).rejects.toThrow('read failed');
      await expect(fresh.getCollectionBlob('x')).rejects.toThrow('read failed');
      await expect(fresh.getCollectionThumbnail('x')).rejects.toThrow('read failed');
      await expect(fresh.getUnlockedMilestones()).rejects.toThrow('read failed');
      await expect(fresh.getScenarioBestScores()).rejects.toThrow('read failed');
      await expect(fresh.getRewards()).rejects.toThrow('read failed');
      await expect(fresh.updateUserNotes('x', 'note')).rejects.toThrow('read failed');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects writes when the transaction errors or aborts', async () => {
    let mode: 'error' | 'abort' = 'error';
    const tx: any = { objectStore: () => ({ put: vi.fn(), delete: vi.fn() }), error: new Error('write failed') };
    const db: any = {
      close: vi.fn(),
      transaction: () => {
        queueMicrotask(() => {
          if (mode === 'error') tx.onerror?.();
          else tx.onabort?.();
        });
        return tx;
      },
    };
    const request: any = {};
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.saveUnlockedMilestones(['a'])).rejects.toThrow('write failed');

      mode = 'abort';
      tx.error = null;
      await expect(fresh.deleteFromCollection('x')).rejects.toThrow(/aborted/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('names its database and its full error', async () => {
    expect((await getCollectionDB()).name).toBe('DarwinCollectionDB');
    const error = new CollectionFullError();
    expect(error.name).toBe('CollectionFullError');
    expect(error.message).toContain(String(MAX_COLLECTION_ENTRIES));
  });

  it('reuses the open connection', async () => {
    await closeCollectionDB();
    const open = vi.spyOn(indexedDB, 'open');
    await getCollectionDB();
    await getCollectionDB();
    expect(open).toHaveBeenCalledTimes(1);
    open.mockRestore();
  });

  it('reads default rewards when none were saved', async () => {
    const db = await getCollectionDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('collection_progress', 'readwrite');
      tx.objectStore('collection_progress').delete('rewards');
      tx.oncomplete = () => resolve();
    });

    expect(await getRewards()).toEqual({ points: 0, spent: 0, unlocks: [], awarded: [] });
  });

  it('round-trips rewards', async () => {
    await saveRewards({ points: 120, spent: 30, unlocks: ['bloom'], awarded: ['first'] });

    expect(await getRewards()).toEqual({ points: 120, spent: 30, unlocks: ['bloom'], awarded: ['first'] });
  });

  it('round-trips scenario best scores', async () => {
    await saveScenarioBestScores({ drought: 42 });

    expect(await getScenarioBestScores()).toEqual({ drought: 42 });
  });

  it('closes a connection that succeeds after the open failed', async () => {
    const close = vi.fn();
    const request: any = { error: new Error('open failed'), result: { close } };
    vi.stubGlobal('indexedDB', {
      open: vi.fn(() => {
        queueMicrotask(() => {
          request.onerror?.();
          // A late success must not leak the connection either.
          request.onsuccess?.();
        });
        return request;
      }),
    });
    vi.resetModules();
    try {
      const fresh = await import('./collectionDB');
      await expect(fresh.getCollectionMetadata()).rejects.toThrow('open failed');
      expect(close).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
