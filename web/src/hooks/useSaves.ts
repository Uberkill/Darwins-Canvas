import { useState, useEffect } from 'react';
import { listSaves, deleteGame, loadGame } from '../utils/saveSystem';
import type { SaveSlotMetadata } from '../utils/saveSystem';
import { worldRef, setWorldDimensions, centerCamera, getAutoFitZoom, resetAnalytics, initializeTerrain } from '../engine/worldRef';
import { getWorldWidth, getWorldHeight } from '../constants';
import { setEntities, clearEntities } from '../engine/entityManager';
import { resetRandom } from '../engine/random';
import { resetTimeline } from '../engine/timeline';
import { seedStarterWorld } from '../engine/starterWorld';
import { dedupeCreatureAssets } from '../utils/creatureAssets';
import { useEngineStore } from '../store/useEngineStore';
import { useUIStore } from '../store/useUIStore';
import { useRewardsStore } from '../features/rewards/useRewardsStore';
import { researchTotals } from '../features/research/researchEffects';

export function useSaves() {
  const [saves, setSaves] = useState<Record<string, SaveSlotMetadata | null>>({
    'slot_1': null,
    'slot_2': null,
    'slot_3': null,
  });
  // The slot list is async: until it settles we do not know which slots are
  // occupied. Starting a "new" world before then would silently overwrite one.
  const [savesLoaded, setSavesLoaded] = useState(false);
  const [savesError, setSavesError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchSaves() {
      try {
        const allSaves = await listSaves();
        if (cancelled) return;
        const newSaves: Record<string, SaveSlotMetadata | null> = { 'slot_1': null, 'slot_2': null, 'slot_3': null };
        for (const save of allSaves) {
          if (newSaves[save.id] !== undefined) {
            newSaves[save.id] = save;
          }
        }
        setSaves(newSaves);
      } catch (err) {
        console.error('Failed to list saves', err);
        if (!cancelled) setSavesError(true);
      } finally {
        if (!cancelled) setSavesLoaded(true);
      }
    }
    fetchSaves();
    return () => { cancelled = true; };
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

  /**
   * Loads or creates the world for a save slot.
   *
   * Returns false when the slot could not be loaded: the caller must not
   * enter the game, otherwise autosave would overwrite the slot with a blank
   * world the player never asked for.
   */
  const executePlay = async (slotId: string, isNew: boolean): Promise<boolean> => {
    // Research unlocks gate tools, decals, pins and starting bonuses: have them
    // in memory before the world opens. A failed read leaves the base game.
    await useRewardsStore.getState().load();
    // A daily expedition seeds the PRNG; normal play must not inherit it.
    resetRandom();
    // A loaded or new world starts a fresh rewind buffer.
    resetTimeline();
    // Analytics are not persisted; never let a previous ecosystem's graph
    // bleed into this one (especially when loading an older save).
    resetAnalytics(worldRef.current);

    if (!isNew) {
      const save = await loadGame(slotId);
      if (!save) return false;

      useEngineStore.getState().setActiveSaveSlot(slotId);
      useEngineStore.getState().setTimeScale(1.0);

      useEngineStore.getState().setPendingMapName(save.name || `Ecosystem ${slotId.replace('slot_', '')}`);
      const creatures = save.creatures || [];
      setEntities(worldRef.current, creatures, save.plants || []);
      // Imported JSON has no shared references, so re-link identical sprite sets
      // before they get written back as N copies.
      dedupeCreatureAssets(creatures);
      worldRef.current.journal = save.journal ?? [];
      worldRef.current.lineage = save.lineage ?? [];
      worldRef.current.clans = save.clans ?? [];
      worldRef.current.structures = save.structures ?? [];
      worldRef.current.relations = save.relations ?? [];
      worldRef.current.devotion = save.devotion ?? { faith: 0, fear: 0 };
      worldRef.current.powers = save.powers ?? [];
      worldRef.current.scratchpad.maxGenerationSeen = (save.lineage ?? []).reduce(
        (max, node) => Math.max(max, node.generation), 0,
      );
      worldRef.current.timeOfDay = save.timeOfDay ?? 0.1;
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
      } else {
        // Legacy save without terrain: never inherit the previous world's
        // terrain (it survives quit-to-title and same-size loads).
        worldRef.current.scratchpad.terrain = undefined;
        worldRef.current.scratchpad.terrainWidth = 0;
        worldRef.current.scratchpad.terrainHeight = 0;
        initializeTerrain(worldRef.current);
        worldRef.current.flags.terrainChanged = true;
      }

      centerCamera();
      const optimalZoom = getAutoFitZoom();
      useUIStore.getState().setTargetZoom(optimalZoom);
      worldRef.current.camera.zoom = optimalZoom;
    } else {
      useEngineStore.getState().setActiveSaveSlot(slotId);
      useEngineStore.getState().setTimeScale(1.0);
      clearEntities(worldRef.current);
      worldRef.current.clans = [];
      worldRef.current.relations = [];
      worldRef.current.devotion = { faith: 0, fear: 0 };
      worldRef.current.powers = [];
      worldRef.current.timeOfDay = 0.1;
      worldRef.current.totalTime = 0;
      // Research bonuses are read once at seed time; they never change mid-world.
      const research = researchTotals(useRewardsStore.getState().unlocks);
      // A new sandbox opens with life in it: the promise is visible at once.
      seedStarterWorld(worldRef.current, {
        extraPlants: research.plants,
        extraCreature: research.creatures > 0,
      });
      // mapSizeMultiplier is set BEFORE executePlay is called via TitleScreen
      useUIStore.getState().openOnboarding();
    }

    return true;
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
    savesLoaded,
    savesError,
    executePlay,
    removeSave
  };
}
