import type { CreatureSize, MovementType, DietType, Decal } from '../../types';

const DB_NAME = 'DarwinCollectionDB';
const DB_VERSION = 4;
const STORE_META = 'collection_meta';
const STORE_BLOBS = 'collection_blobs';
const STORE_PROGRESS = 'collection_progress';
// IDLE-only images for catalog lists: reading the full blob (drawing + four
// baked sprites) per entry was pure memory waste.
const STORE_THUMBS = 'collection_thumbnails';
/** Progress record holding the monotonic catalog number. */
const CATALOG_COUNTER_ID = 'catalog_counter';

/**
 * Hard cap on saved creatures. Saving stores a drawing plus baked sprites per
 * entry, so an unbounded collection eventually hits the origin's storage quota
 * (and can starve game saves). At the cap we refuse new captures - never delete
 * the player's collection silently.
 */
export const MAX_COLLECTION_ENTRIES = 250

export class CollectionFullError extends Error {
  constructor() {
    super(`The Darwinpedia is full (${MAX_COLLECTION_ENTRIES} creatures). Delete some to save new ones.`)
    this.name = 'CollectionFullError'
  }
}

import type { LoreProfile, LoreInput } from '../../utils/loreGenerator';
import { generateEpitaph } from '../../utils/loreGenerator';

/**
 * Resolves only when the transaction commits, and rejects on abort as well as
 * error: an aborted transaction (connection closed, quota) used to leave the
 * caller's promise pending forever.
 */
function settleTransaction(
  transaction: IDBTransaction,
  resolve: () => void,
  reject: (reason: unknown) => void,
): void {
  transaction.oncomplete = () => resolve();
  transaction.onerror = () => reject(transaction.error);
  transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted'));
}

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

/** IDLE-only image kept beside the metadata for fast catalog lists. */
export interface CollectionThumbnail {
  id: string;
  src: string;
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
    let settled = false;

    request.onerror = () => {
      settled = true;
      reject(request.error);
    };
    // Never let a blocked upgrade hang the Darwinpedia forever.
    request.onblocked = () => {
      settled = true;
      reject(new Error('Darwinpedia storage is blocked by another tab. Close other tabs and try again.'));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (settled) {
        db.close();
        return;
      }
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
      // v4: small thumbnails for the catalog list. Additive; old entries
      // simply fall back to their blob until re-saved.
      if (!db.objectStoreNames.contains(STORE_THUMBS)) {
        db.createObjectStore(STORE_THUMBS, { keyPath: 'id' });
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
    const transaction = db.transaction([STORE_META, STORE_BLOBS, STORE_PROGRESS, STORE_THUMBS], 'readwrite');
    const metaStore = transaction.objectStore(STORE_META);
    const blobStore = transaction.objectStore(STORE_BLOBS);
    const progressStore = transaction.objectStore(STORE_PROGRESS);
    const thumbStore = transaction.objectStore(STORE_THUMBS);
    thumbStore.put({ id: uniqueId, src: creature.bakedSprites?.IDLE || creature.drawingData });

    // The catalog number comes from a persisted counter, not max(existing)+1:
    // deleting the newest entry used to hand its number to the next creature,
    // contradicting the "immutable Pokédex numbering" contract.
    const counterReq = progressStore.get(CATALOG_COUNTER_ID);
    counterReq.onerror = () => reject(counterReq.error);
    counterReq.onsuccess = () => {
      const counter = counterReq.result as CatalogCounterRecord | undefined;
      const allReq = metaStore.getAll();
      allReq.onerror = () => reject(allReq.error);
      allReq.onsuccess = () => {
        const existing = allReq.result as CollectionMeta[];
        if (existing.length >= MAX_COLLECTION_ENTRIES) {
          transaction.abort();
          reject(new CollectionFullError());
          return;
        }
        // Legacy collections predate the counter: start above their highest id.
        const highest = existing.reduce((max, item) => Math.max(max, item.catalogId || 0), 0);
        const next = Math.max(highest, counter?.value ?? 0) + 1;
        progressStore.put({ id: CATALOG_COUNTER_ID, unlocked: [], updatedAt: Date.now(), value: next });
        metaStore.put({ ...meta, catalogId: next });
        blobStore.put(blob);
      };
    };

    settleTransaction(transaction, resolve, reject);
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

/** Small IDLE-only image for catalog lists, or null for legacy entries. */
export async function getCollectionThumbnail(id: string): Promise<string | null> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_THUMBS, 'readonly');
    const request = transaction.objectStore(STORE_THUMBS).get(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve((request.result as CollectionThumbnail | undefined)?.src ?? null);
  });
}

export async function deleteFromCollection(id: string): Promise<void> {
  const db = await getCollectionDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_META, STORE_BLOBS, STORE_THUMBS], 'readwrite');
    const metaStore = transaction.objectStore(STORE_META);
    const blobStore = transaction.objectStore(STORE_BLOBS);
    
    metaStore.delete(id);
    blobStore.delete(id);
    transaction.objectStore(STORE_THUMBS).delete(id);
    
    settleTransaction(transaction, resolve, reject);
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
      if (!data) {
        reject(new Error('Record not found'));
        transaction.abort();
        return;
      }
      data.userNotes = notes;
      metaStore.put(data);
    };

    // Resolve on commit, not on put success: a later abort would otherwise
    // report the note as saved when it was not.
    settleTransaction(transaction, resolve, reject);
  });
}

// ─── Cross-save progress ─────────────────────────────────────────────────────

export interface ProgressRecord {
  id: string;
  unlocked: string[];
  updatedAt: number;
}

/** Progress record holding the monotonic catalog number. */
interface CatalogCounterRecord extends ProgressRecord {
  value: number;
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
    settleTransaction(transaction, resolve, reject);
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
    settleTransaction(transaction, resolve, reject);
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
    settleTransaction(transaction, resolve, reject);
  });
}
