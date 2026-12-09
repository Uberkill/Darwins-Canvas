import { useState, useEffect } from 'react';
import { listSaves, deleteGame, loadGame } from '../utils/saveSystem';
import type { SaveSlotMetadata } from '../utils/saveSystem';
import { worldRef, setWorldDimensions, centerCamera, getAutoFitZoom, resetAnalytics } from '../engine/worldRef';
import { getWorldWidth, getWorldHeight } from '../constants';
import { setEntities, clearEntities } from '../engine/entityManager';
import { resetRandom } from '../engine/random';
import { seedStarterWorld } from '../engine/starterWorld';
import { useEngineStore } from '../store/useEngineStore';
import { useUIStore } from '../store/useUIStore';

export function useSaves() {
  const [saves, setSaves] = useState<Record<string, SaveSlotMetadata | null>>({
    'slot_1': null,
    'slot_2': null,
    'slot_3': null,
  });

  useEffect(() => {
    async function fetchSaves() {
      const allSaves = await listSaves();
      const newSaves: Record<string, SaveSlotMetadata | null> = { 'slot_1': null, 'slot_2': null, 'slot_3': null };
      for (const save of allSaves) {
        if (newSaves[save.id] !== undefined) {
          newSaves[save.id] = save;
        }
      }
      setSaves(newSaves);
    }
    fetchSaves();
  }, []);

  const hasSaves = Object.values(saves).some(s => s !== null);

  const mostRecentSlot = Object.values(saves).reduce<string | null>((recent, save) => {
    if (!save) return recent;
    if (!recent) return save.id;
    const recentSave = saves[recent];
    if (recentSave && save.lastSaved > recentSave.lastSaved) {
      return save.id;
    }
    return recent;
  }, null);

  const executePlay = async (slotId: string, isNew: boolean) => {
    useEngineStore.getState().setActiveSaveSlot(slotId);
    useEngineStore.getState().setTimeScale(1.0);
    // A daily expedition seeds the PRNG; normal play must not inherit it.
    resetRandom();
    // Analytics are not persisted; never let a previous ecosystem's graph
    // bleed into this one (especially when loading an older save).
    resetAnalytics(worldRef.current);
    
    if (!isNew) {
      const save = await loadGame(slotId);
      if (save) {
        useEngineStore.getState().setPendingMapName(save.name || `Ecosystem ${slotId.replace('slot_', '')}`);
        setEntities(worldRef.current, save.creatures || [], save.plants || []);
        worldRef.current.journal = save.journal ?? [];
        worldRef.current.lineage = save.lineage ?? [];
        worldRef.current.scratchpad.maxGenerationSeen = (save.lineage ?? []).reduce(
          (max, node) => Math.max(max, node.generation), 0,
        );
        worldRef.current.timeOfDay = save.timeOfDay || 0.1;
        worldRef.current.weather = save.weather || 'CLEAR';
        worldRef.current.totalTime = save.totalTime || 0;
        const saveMult = save.mapSizeMultiplier || 1;
        worldRef.current.mapSizeMultiplier = saveMult;
        
        // Use explicitly saved dimensions, or fallback to constants for older saves
        const w = save.worldWidth || getWorldWidth() * saveMult;
        const h = save.worldHeight || getWorldHeight() * saveMult;
        setWorldDimensions(w, h);
        
        if (save.terrain) {
          worldRef.current.scratchpad.terrain = save.terrain;
          worldRef.current.scratchpad.terrainWidth = save.terrainWidth;
          worldRef.current.scratchpad.terrainHeight = save.terrainHeight;
          worldRef.current.flags.terrainChanged = true;
        }

        centerCamera();
        const optimalZoom = getAutoFitZoom();
        useUIStore.getState().setTargetZoom(optimalZoom);
        worldRef.current.camera.zoom = optimalZoom;
      }
    } else {
      clearEntities(worldRef.current);
      worldRef.current.timeOfDay = 0.1;
      worldRef.current.totalTime = 0;
      // A new sandbox opens with life in it: the promise is visible at once.
      seedStarterWorld(worldRef.current);
      // mapSizeMultiplier is set BEFORE executePlay is called via TitleScreen
      useUIStore.getState().openOnboarding();
    }
  };

  const removeSave = async (slotId: string) => {
    try {
      await deleteGame(slotId);
      setSaves(prev => ({ ...prev, [slotId]: null }));
    } catch (err) {
      console.error('Failed to delete save', err);
    }
  };

  return {
    saves,
    hasSaves,
    mostRecentSlot,
    executePlay,
    removeSave
  };
}
