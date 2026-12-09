import { create } from 'zustand';
import type { EngineStore } from '../types';

export const useEngineStore = create<EngineStore>()((set) => ({
  timeScale: 1.0,
  previousTimeScale: 1.0,
  setTimeScale: (scale) => set((state) => ({
    timeScale: scale,
    previousTimeScale: scale > 0 ? scale : state.previousTimeScale,
  })),

  activeSaveSlot: null,
  setActiveSaveSlot: (slot) => set({ activeSaveSlot: slot }),
  
  pendingMapName: null,
  setPendingMapName: (name) => set({ pendingMapName: name }),

  saveStatus: 'idle',
  setSaveStatus: (status) => set({ saveStatus: status }),

  pendingCreature: null,
  queueCreature: (c) => set({ pendingCreature: c }),
  clearQueue: () => set({ pendingCreature: null }),

  pendingTitleMenu: null,
  setPendingTitleMenu: (menu) => set({ pendingTitleMenu: menu }),
}));
