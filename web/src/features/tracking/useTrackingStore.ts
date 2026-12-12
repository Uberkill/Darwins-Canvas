import { create } from 'zustand';
import { useRewardsStore } from '../rewards/useRewardsStore';
import { researchTotals } from '../research/researchEffects';

interface TrackingState {
  trackedIds: Set<string>;
  unreadReports: number;
  tagCreature: (id: string) => void;
  untrackCreature: (id: string) => void;
  incrementUnread: () => void;
  clearUnread: () => void;
  /**
   * Restores tracking for a newly opened world. Ids that are no longer alive
   * are dropped, so a different save never inherits another world's pins.
   */
  restoreForWorld: (livingIds: Set<string>) => void;
}

export const MAX_TRACKED = 3;

/** Base slots plus any bought with Research Points. */
export function maxTrackedFor(unlocks: readonly string[]): number {
  return MAX_TRACKED + researchTotals(unlocks).pins;
}

export function maxTrackedCreatures(): number {
  return maxTrackedFor(useRewardsStore.getState().unlocks);
}

/** Survives reloads; reconciled against the living world on load. */
const STORAGE_KEY = 'darwins-canvas-tracking';

interface PersistedTracking {
  trackedIds: string[];
  unreadReports: number;
}

function loadPersisted(): PersistedTracking {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { trackedIds: [], unreadReports: 0 };
    const data = JSON.parse(raw) as Partial<PersistedTracking>;
    return {
      trackedIds: Array.isArray(data.trackedIds)
        ? data.trackedIds.filter((id): id is string => typeof id === 'string')
        : [],
      unreadReports: typeof data.unreadReports === 'number' && Number.isFinite(data.unreadReports)
        ? Math.max(0, data.unreadReports)
        : 0,
    };
  } catch {
    return { trackedIds: [], unreadReports: 0 };
  }
}

function savePersisted(trackedIds: Set<string>, unreadReports: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ trackedIds: [...trackedIds], unreadReports }));
  } catch {
    // Storage blocked/full: tracking still works for this session.
  }
}

export const useTrackingStore = create<TrackingState>((set) => ({
  trackedIds: new Set<string>(),
  unreadReports: 0,
  tagCreature: (id) => set((state) => {
    if (state.trackedIds.has(id) || state.trackedIds.size >= maxTrackedCreatures()) {
      return state;
    }
    const next = new Set(state.trackedIds);
    next.add(id);
    savePersisted(next, state.unreadReports);
    return { trackedIds: next };
  }),
  untrackCreature: (id) => set((state) => {
    const next = new Set(state.trackedIds);
    next.delete(id);
    savePersisted(next, state.unreadReports);
    return { trackedIds: next };
  }),
  incrementUnread: () => set((state) => {
    savePersisted(state.trackedIds, state.unreadReports + 1);
    return { unreadReports: state.unreadReports + 1 };
  }),
  clearUnread: () => set((state) => {
    savePersisted(state.trackedIds, 0);
    return { unreadReports: 0 };
  }),
  restoreForWorld: (livingIds) => {
    const persisted = loadPersisted();
    const tracked = new Set(persisted.trackedIds.filter((id) => livingIds.has(id)));
    savePersisted(tracked, persisted.unreadReports);
    set({ trackedIds: tracked, unreadReports: persisted.unreadReports });
  },
}));
