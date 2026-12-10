import { create } from 'zustand';
import { getCollectionMetadata, deleteFromCollection, MAX_COLLECTION_ENTRIES } from './collectionDB';
import type { CollectionMeta } from './collectionDB';

interface CollectionState {
  isOpen: boolean;
  metadata: CollectionMeta[];
  isLoading: boolean;
  selectedId: string | null;
  /** Bytes used by this origin and the browser's quota, when available. */
  storage: { usage: number; quota: number } | null;
  isFull: boolean;
  
  // Actions
  openCollection: () => Promise<void>;
  closeCollection: () => void;
  selectCreature: (id: string | null) => void;
  removeCreature: (id: string) => Promise<void>;
  updateNotes: (id: string, notes: string) => void;
}

async function readStorage(): Promise<{ usage: number; quota: number } | null> {
  try {
    const estimate = await navigator.storage?.estimate?.();
    if (!estimate || estimate.usage === undefined || estimate.quota === undefined) return null;
    return { usage: estimate.usage, quota: estimate.quota };
  } catch {
    return null;
  }
}

export const useCollectionStore = create<CollectionState>((set) => ({
  isOpen: false,
  metadata: [],
  isLoading: false,
  selectedId: null,
  storage: null,
  isFull: false,

  openCollection: async () => {
    set({ isOpen: true, isLoading: true });
    try {
      const items = await getCollectionMetadata();
      const storage = await readStorage();
      set({ metadata: items, isLoading: false, storage, isFull: items.length >= MAX_COLLECTION_ENTRIES });
    } catch (err) {
      console.error('Failed to load collection metadata', err);
      set({ isLoading: false });
    }
  },

  closeCollection: () => {
    set({ isOpen: false, selectedId: null });
  },

  selectCreature: (id) => {
    set({ selectedId: id });
  },

  removeCreature: async (id) => {
    await deleteFromCollection(id);
    const storage = await readStorage();
    set((state) => {
      const metadata = state.metadata.filter((item) => item.id !== id);
      return {
        metadata,
        storage,
        isFull: metadata.length >= MAX_COLLECTION_ENTRIES,
        selectedId: state.selectedId === id ? null : state.selectedId,
      };
    });
  },

  updateNotes: (id, notes) => {
    set((state) => ({
      metadata: state.metadata.map((item) =>
        item.id === id ? { ...item, userNotes: notes } : item
      )
    }));
  }
}));
