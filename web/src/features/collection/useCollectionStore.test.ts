import { describe, it, expect, beforeEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { useCollectionStore } from './useCollectionStore';
import { saveToCollection, getCollectionDB, closeCollectionDB } from './collectionDB';

describe('useCollectionStore', () => {
  beforeEach(async () => {
    const db = await getCollectionDB();
    return new Promise((resolve) => {
      const tx = db.transaction(['collection_meta', 'collection_blobs'], 'readwrite');
      tx.objectStore('collection_meta').clear();
      tx.objectStore('collection_blobs').clear();
      tx.oncomplete = () => {
        useCollectionStore.setState({ isOpen: false, metadata: [], isLoading: false, selectedId: null });
        resolve(undefined);
      };
    });
  });

  it('loads metadata when opened', async () => {
    const mockCreature = {
      name: 'StoreTest',
      size: 'LARGE' as const,
      movement: 'HOPPER' as const,
      diet: 'OMNIVORE' as const,
      drawingData: 'data:image/png;base64,mock',
      decals: [],
    };
    await saveToCollection(mockCreature);

    expect(useCollectionStore.getState().metadata.length).toBe(0);
    
    await useCollectionStore.getState().openCollection();
    
    expect(useCollectionStore.getState().isOpen).toBe(true);
    expect(useCollectionStore.getState().metadata.length).toBe(1);
    expect(useCollectionStore.getState().metadata[0].name).toBe('StoreTest');
  });

  it('removes creature correctly', async () => {
    await saveToCollection({
      name: 'ToRemove', size: 'SMALL' as const, movement: 'PACER' as const, diet: 'CARNIVORE' as const, drawingData: 'x', decals: []
    });

    await useCollectionStore.getState().openCollection();
    const id = useCollectionStore.getState().metadata[0].id;
    useCollectionStore.getState().selectCreature(id);

    expect(useCollectionStore.getState().selectedId).toBe(id);

    await useCollectionStore.getState().removeCreature(id);

    expect(useCollectionStore.getState().metadata.length).toBe(0);
    expect(useCollectionStore.getState().selectedId).toBeNull();
  });

  it('closes the collection and clears the selection', () => {
    useCollectionStore.setState({ isOpen: true, selectedId: 'abc' });

    useCollectionStore.getState().closeCollection();

    expect(useCollectionStore.getState().isOpen).toBe(false);
    expect(useCollectionStore.getState().selectedId).toBeNull();
  });

  it('updates notes for an existing entry and leaves others alone', () => {
    useCollectionStore.setState({
      metadata: [
        { id: 'a', name: 'A', size: 'SMALL', movement: 'CRAWLER', diet: 'HERBIVORE', dateSaved: 1 },
        { id: 'b', name: 'B', size: 'SMALL', movement: 'CRAWLER', diet: 'HERBIVORE', dateSaved: 2 },
      ],
    });

    useCollectionStore.getState().updateNotes('a', 'hello');
    useCollectionStore.getState().updateNotes('missing', 'ignored');

    const [a, b] = useCollectionStore.getState().metadata;
    expect(a.userNotes).toBe('hello');
    expect(b.userNotes).toBeUndefined();
  });

  it('reports storage usage when the browser exposes an estimate', async () => {
    const estimate = vi.fn().mockResolvedValue({ usage: 123, quota: 456 });
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { estimate } });
    try {
      await useCollectionStore.getState().openCollection();
      expect(useCollectionStore.getState().storage).toEqual({ usage: 123, quota: 456 });
    } finally {
      delete (navigator as any).storage;
    }
  });

  it('treats a failed storage estimate as unknown', async () => {
    const estimate = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { estimate } });
    try {
      await useCollectionStore.getState().openCollection();
      expect(useCollectionStore.getState().storage).toBeNull();
    } finally {
      delete (navigator as any).storage;
    }
  });

  it('survives a failed metadata load', async () => {
    await closeCollectionDB();
    const open = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => { throw new Error('denied') });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await useCollectionStore.getState().openCollection();
      expect(useCollectionStore.getState().isLoading).toBe(false);
      expect(error).toHaveBeenCalled();
    } finally {
      open.mockRestore();
      error.mockRestore();
    }
  });

  it('keeps a selection that points at another entry when removing', async () => {
    await saveToCollection({
      name: 'Keep', size: 'SMALL', movement: 'PACER', diet: 'CARNIVORE', drawingData: 'x', decals: [],
    });
    await useCollectionStore.getState().openCollection();
    const kept = useCollectionStore.getState().metadata[0];

    await saveToCollection({
      name: 'Gone', size: 'SMALL', movement: 'PACER', diet: 'CARNIVORE', drawingData: 'x', decals: [],
    });
    await useCollectionStore.getState().openCollection();
    const gone = useCollectionStore.getState().metadata.find((item) => item.name === 'Gone')!;

    useCollectionStore.getState().selectCreature(kept.id);
    await useCollectionStore.getState().removeCreature(gone.id);

    expect(useCollectionStore.getState().selectedId).toBe(kept.id);
  });
});
