import { useEffect } from 'react';
import type { GodTool } from '../types';
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { useCollectionStore } from '../features/collection/useCollectionStore';
import { audio } from '../engine/audioEngine';
import { isInteractiveTarget, isTypingTarget } from '../utils/inputGuards';
import { isGodToolUnlocked } from '../features/research/researchEffects';
import { GOD_TOOL_ORDER } from '../constants/godTools';

/** Digit hotkeys follow the God Toolbar's visual order (one shared list). */
export const TOOL_HOTKEYS: GodTool[] = GOD_TOOL_ORDER;

function isModalOpen(): boolean {
  const ui = useUIStore.getState();
  return ui.isPanelOpen || ui.isPauseMenuOpen || ui.isTutorialOpen ||
    ui.isOnboardingOpen || ui.isStatsOpen || ui.isWorldMapOpen || ui.isPhotoMode ||
    !!ui.confirmDialog || useCollectionStore.getState().isOpen;
}

/**
 * Global gameplay shortcuts:
 *   1-9    select god tool
 *   Space  pause / resume the simulation
 *   H / ?  open the Field Guide
 *   M      open the World Map
 *
 * Ignored while typing, while a modal is open, and on the title screen.
 */
export function useKeyboardShortcuts(isPlaying: boolean): void {
  useEffect(() => {
    if (!isPlaying) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isModalOpen()) return;

      const engine = useEngineStore.getState();
      const ui = useUIStore.getState();

      if (e.code === 'Space') {
        // Let a focused button receive Space as its activation key.
        if (isInteractiveTarget(e.target)) return;
        e.preventDefault();
        engine.setTimeScale(engine.timeScale === 0 ? engine.previousTimeScale : 0);
        return;
      }

      if (e.key === 'h' || e.key === 'H' || e.key === '?') {
        e.preventDefault();
        ui.openTutorial();
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        ui.openWorldMap();
        return;
      }

      const index = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].indexOf(e.code);
      if (index !== -1) {
        e.preventDefault();
        const tool = TOOL_HOTKEYS[index];
        // A researched tool is hidden until bought: its hotkey does nothing.
        if (tool && !isGodToolUnlocked(tool)) return;
        if (tool !== ui.activeTool) {
          ui.setActiveTool(tool);
          engine.clearQueue();
          audio.playUIClick();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying]);
}
