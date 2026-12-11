import { describe, it, expect, beforeEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { saveToCollection, getCollectionMetadata, getCollectionBlob, getCollectionThumbnail, deleteFromCollection, getCollectionDB, closeCollectionDB, updateUserNotes, MAX_COLLECTION_ENTRIES, CollectionFullError } from './collectionDB';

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
});
