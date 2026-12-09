import type { CreatureSize, MovementType, DietType, Decal } from '../../types';

const DB_NAME = 'DarwinCollectionDB';
const DB_VERSION = 3;
const STORE_META = 'collection_meta';
const STORE_BLOBS = 'collection_blobs';
const STORE_PROGRESS = 'collection_progress';

import type { LoreProfile, LoreInput } from '../../utils/loreGenerator';
import { generateEpitaph } from '../../utils/loreGenerator';

export interface CollectionMeta {
  id: string;
  catalogId?: number; // Added for immutable Pokédex-style numbering
  name: string;
  size: CreatureSize;
  movement: MovementType;
  diet: DietType;
  dateSaved: number;
  kills?: number;
  foodEaten?: number;
  ageAtSave?: number;
  loreProfile?: LoreProfile;
  epitaph?: string;
  userNotes?: string;
}

export interface CollectionBlob {
  id: string;
  drawingData: string;
  decals: Decal[];
  bakedSprites?: {
    IDLE: string;
    SLEEPING: string;
    EATING: string;
    FIGHTING: string;
  };
}

/** The subset of a creature the collection stores (structural, so saves and
 *  live creatures both fit). */
export type CollectableCreature = LoreInput & {
  name: string;
  size: CreatureSize;
  movement: MovementType;
  diet: DietType;
  drawingData: string;
  decals?: Decal[];
  bakedSprites?: CollectionBlob['bakedSprites'];
};

let dbPromise: Promise<IDBDatabase> | null = null;

export function getCollectionDB(): Promise<IDBDatabase> {
  const cached = dbPromise;
  if (cached) return cached;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
      // v3: cross-save progress (milestones, later unlocks). The upgrade only
      // adds the store; existing collection data is untouched.
      if (!db.objectStoreNames.contains(STORE_PROGRESS)) {
        db.createObjectStore(STORE_PROGRESS, { keyPath: 'id' });
      }
    };
  });

  // Never cache a rejected open request: one transient failure would
  // disable the collection for the rest of the session.
  opening.catch(() => {
    if (dbPromise === opening) dbPromise = null;
  });
  dbPromise = opening;
  return opening;
}

/** Closes the cached connection so the database can be deleted or upgraded. */
export async function closeCollectionDB(): Promise<void> {
  const pending = dbPromise;
  dbPromise = null;
  if (!pending) return;
  try {
    (await pending).close();
  } catch {
    // The open request already failed; nothing to close.
  }
}

export async function saveToCollection(creature: CollectableCreature, loreProfile?: LoreProfile): Promise<void> {
  const db = await getCollectionDB();

  // Generate a unique ID so we can save the same creature multiple times if we want
  const uniqueId = `collect_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const meta: CollectionMeta = {
    id: uniqueId,
    name: creature.name,
    size: creature.size,
    movement: creature.movement,
    diet: creature.diet,
    dateSaved: Date.now(),
    kills: creature.kills || 0,
    foodEaten: creature.foodEaten || 0,
    ageAtSave: creature.age || 0,
    loreProfile: loreProfile,
    epitaph: generateEpitaph(creature),
    userNotes: ''
  };

  const blob: CollectionBlob = {
    id: uniqueId,
    drawingData: creature.drawingData,
    decals: creature.decals || [],
    bakedSprites: creature.bakedSprites
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
    const metaStore = transaction.objectStore(STORE_META);
    const blobStore = transaction.objectStore(STORE_BLOBS);

    // Read the current max catalogId inside the SAME transaction that writes,
    // so two rapid saves can never be assigned the same catalog number.
    const allReq = metaStore.getAll();
    allReq.onerror = () => reject(allReq.error);
    allReq.onsuccess = () => {
      const existing = allReq.result as CollectionMeta[];
      const maxCatalogId = existing.reduce((max, item) => Math.max(max, item.catalogId || 0), 0);
      metaStore.put({ ...meta, catalogId: maxCatalogId + 1 });
      blobStore.put(blob);
    };

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function getCollectionMetadata(): Promise<CollectionMeta[]> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_META, 'readonly');
    const store = transaction.objectStore(STORE_META);
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const items = request.result as CollectionMeta[];
      // Sort by newest first
      items.sort((a, b) => b.dateSaved - a.dateSaved);
      resolve(items);
    };
  });
}

export async function getCollectionBlob(id: string): Promise<CollectionBlob | null> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_BLOBS, 'readonly');
    const store = transaction.objectStore(STORE_BLOBS);
    const request = store.get(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result || null);
  });
}

export async function deleteFromCollection(id: string): Promise<void> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
    const metaStore = transaction.objectStore(STORE_META);
    const blobStore = transaction.objectStore(STORE_BLOBS);
    
    metaStore.delete(id);
    blobStore.delete(id);
    
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function updateUserNotes(id: string, notes: string): Promise<void> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_META, 'readwrite');
    const metaStore = transaction.objectStore(STORE_META);
    const getReq = metaStore.get(id);

    getReq.onerror = () => reject(getReq.error);
    getReq.onsuccess = () => {
      const data = getReq.result as CollectionMeta;
      if (data) {
        data.userNotes = notes;
        const putReq = metaStore.put(data);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      } else {
        reject(new Error('Record not found'));
      }
    };
  });
}

// ─── Cross-save progress ─────────────────────────────────────────────────────

export interface ProgressRecord {
  id: string;
  unlocked: string[];
  updatedAt: number;
}

/** Returns the milestone ids unlocked on this device. */
export async function getUnlockedMilestones(): Promise<string[]> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_PROGRESS, 'readonly');
    const request = transaction.objectStore(STORE_PROGRESS).get('milestones');
    request.onerror = () => reject(request.error);
    request.onsuccess = () =>
      resolve((request.result as ProgressRecord | undefined)?.unlocked ?? []);
  });
}

export async function saveUnlockedMilestones(unlocked: string[]): Promise<void> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_PROGRESS, 'readwrite');
    const record: ProgressRecord = { id: 'milestones', unlocked, updatedAt: Date.now() };
    transaction.objectStore(STORE_PROGRESS).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export interface ScenarioProgressRecord {
  id: 'scenarios';
  best: Record<string, number>;
  updatedAt: number;
}/** Best score per scenario score key (daily runs are keyed by date). */
export async function getScenarioBestScores(): Promise<Record<string, number>> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_PROGRESS, 'readonly');
    const request = transaction.objectStore(STORE_PROGRESS).get('scenarios');
    request.onerror = () => reject(request.error);
    request.onsuccess = () =>
      resolve((request.result as ScenarioProgressRecord | undefined)?.best ?? {});
  });
}

export async function saveScenarioBestScores(best: Record<string, number>): Promise<void> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_PROGRESS, 'readwrite');
    const record: ScenarioProgressRecord = { id: 'scenarios', best, updatedAt: Date.now() };
    transaction.objectStore(STORE_PROGRESS).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export interface RewardsRecord {
  id: 'rewards';
  points: number;      // total Research Points earned
  spent: number;
  unlocks: string[];   // purchased unlock ids
  awarded: string[];   // one-time award keys already granted
  updatedAt: number;
}

export interface RewardsData {
  points: number;
  spent: number;
  unlocks: string[];
  awarded: string[];
}

export async function getRewards(): Promise<RewardsData> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_PROGRESS, 'readonly');
    const request = transaction.objectStore(STORE_PROGRESS).get('rewards');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const record = request.result as RewardsRecord | undefined;
      resolve({
        points: record?.points ?? 0,
        spent: record?.spent ?? 0,
        unlocks: record?.unlocks ?? [],
        awarded: record?.awarded ?? [],
      });
    };
  });
}

export async function saveRewards(data: RewardsData): Promise<void> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_PROGRESS, 'readwrite');
    const record: RewardsRecord = { id: 'rewards', ...data, updatedAt: Date.now() };
    transaction.objectStore(STORE_PROGRESS).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}
