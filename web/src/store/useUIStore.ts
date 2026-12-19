import { create } from 'zustand';
import type { UIStore } from '../types';



export const useUIStore = create<UIStore>()((set) => ({
  activeTool: 'POINTER',
  setActiveTool: (tool) => set({ activeTool: tool }),

  selectedCreatureId: null,
  // The two inspectors are exclusive: selecting one clears the other.
  setSelectedCreatureId: (id) => set((state) => ({
    selectedCreatureId: id,
    selectedStructureId: id ? null : state.selectedStructureId,
  })),

  selectedStructureId: null,
  setSelectedStructureId: (id) => set((state) => ({
    selectedStructureId: id,
    selectedCreatureId: id ? null : state.selectedCreatureId,
  })),

  cameraMode: 'FREE',
  setCameraMode: (mode) => set({ cameraMode: mode }),
  
  targetZoom: 1.0,
  setTargetZoom: (zoom) => set({ targetZoom: zoom }),
  
  keys: { up: false, down: false, left: false, right: false },
  setKeys: (newKeys) => set((state) => ({ keys: { ...state.keys, ...newKeys } })),
  panSpeed: 1200,

  isPanelOpen: false,
  openPanel: () => set({ isPanelOpen: true }),
  closePanel: () => set({ isPanelOpen: false }),

  isTutorialOpen: false,
  openTutorial: () => set({ isTutorialOpen: true }),
  closeTutorial: () => set({ isTutorialOpen: false }),

  isOnboardingOpen: false,
  openOnboarding: () => set({ isOnboardingOpen: true }),
  closeOnboarding: () => set({ isOnboardingOpen: false }),

  isStatsOpen: false,
  openStats: () => set({ isStatsOpen: true }),
  closeStats: () => set({ isStatsOpen: false }),

  isWorldMapOpen: false,
  openWorldMap: () => set({ isWorldMapOpen: true }),
  closeWorldMap: () => set({ isWorldMapOpen: false }),

  isPauseMenuOpen: false,
  openPauseMenu: () => set({ isPauseMenuOpen: true }),
  closePauseMenu: () => set({ isPauseMenuOpen: false }),

  isPhotoMode: false,
  // A clean view: no god tool stays armed while the toolbar is hidden.
  openPhotoMode: () => set({ isPhotoMode: true, isPauseMenuOpen: false, activeTool: 'POINTER' }),
  closePhotoMode: () => set({ isPhotoMode: false }),

  isTimelineOpen: false,
  openTimeline: () => set({ isTimelineOpen: true }),
  closeTimeline: () => set({ isTimelineOpen: false }),

  isTabBlocked: false,
  setTabBlocked: (blocked) => set({ isTabBlocked: blocked }),

  confirmDialog: null,
  requestConfirm: (message, onConfirm, onCancel) => set({ confirmDialog: { message, onConfirm, onCancel } }),
  closeConfirm: () => set({ confirmDialog: null }),
}));
