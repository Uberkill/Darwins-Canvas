import { worldRef } from '../engine/worldRef';
import { random } from '../engine/random';
import { spawnCreature, spawnPlant, killCreature } from '../engine/entityManager';
import { buildCreature } from '../engine/creatureFactory';
import { spawnBaby } from '../engine/reproduction';
import { getGlobalPopulationCap } from '../constants';
import { preloadImage } from '../renderer/imageCache';
import { audio } from '../engine/audioEngine';
import { pushJournal } from '../engine/journal';
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';

export function useGodTools() {
  const handleSummon = (pt: { x: number, y: number }): boolean => {
    const pending = useEngineStore.getState().pendingCreature;
    if (pending) {
      const creature = buildCreature(pending, worldRef.current.worldWidth, worldRef.current.worldHeight);
      creature.x = pt.x;
      creature.y = pt.y;
      preloadImage(creature.id, creature.drawingData);
      spawnCreature(worldRef.current, creature);
      pushJournal(worldRef.current, {
        type: 'PLAYER_TOOL', textKey: 'summon', creatureIds: [creature.id],
        data: { name: creature.name },
      });
      
      audio.playSpawn();
      if (!worldRef.current.visualEffects) worldRef.current.visualEffects = [];
      worldRef.current.visualEffects.push({
        id: crypto.randomUUID(),
        type: 'SPAWN',
        x: pt.x,
        y: pt.y,
        timer: 1.0,
        maxTimer: 1.0,
        seed: random()
      });
      
      useEngineStore.getState().clearQueue();
      return true;
    }
    return false;
  };

  const handleGodToolClick = (pt: { x: number, y: number }, hitId: string | null, activeTool: string) => {    if (activeTool === 'POINTER') {
      if (hitId) {
        audio.playGodTool('POINTER');
        useUIStore.getState().setSelectedCreatureId(hitId);
        useUIStore.getState().setCameraMode('TRACKING');
        useUIStore.getState().setTargetZoom(3.0);
      } else {
        useUIStore.getState().setSelectedCreatureId(null);
      }
    } else if (activeTool === 'SMITE') {
      if (hitId) {
        audio.playGodTool('SMITE');
        const target = worldRef.current.creatures.find(c => c.id === hitId);
        killCreature(worldRef.current, hitId);
        worldRef.current.hoveredEntityId = null;
        pushJournal(worldRef.current, {
          type: 'PLAYER_TOOL', textKey: 'smite', creatureIds: [hitId],
          data: { name: target?.name ?? 'a creature' },
        });
      }
    } else if (activeTool === 'HEAL') {
      if (hitId) {
        audio.playGodTool('HEAL');
        const target = worldRef.current.creatures.find(c => c.id === hitId);
        if (target) {
          target.health = target.maxHealth;
          target.stamina = target.maxStamina;
          target.hunger = Math.max(target.hunger, 80);
          pushJournal(worldRef.current, {
            type: 'PLAYER_TOOL', textKey: 'heal', creatureIds: [target.id],
            data: { name: target.name },
          });
        }
      }
    } else if (activeTool === 'FEED') {
      audio.playGodTool('FEED');
      spawnPlant(worldRef.current, {
        id: crypto.randomUUID(),
        type: 'PLANT',
        x: pt.x,
        y: pt.y,
        growthStage: 1, // fully grown so it can be eaten immediately
        wobblePhase: random() * Math.PI * 2,
      });
      pushJournal(worldRef.current, { type: 'PLAYER_TOOL', textKey: 'feed' });
    } else if (activeTool === 'LURE') {
      audio.playGodTool('LURE');
      worldRef.current.activeLure = { x: pt.x, y: pt.y, timer: 2 };
      pushJournal(worldRef.current, { type: 'PLAYER_TOOL', textKey: 'lure' });
    } else if (activeTool === 'CLONE') {
      if (hitId) {
        if (worldRef.current.creatures.length >= getGlobalPopulationCap(worldRef.current.worldWidth, worldRef.current.worldHeight)) {
          audio.playGodTool('SMITE'); // error sound
        } else {
          const target = worldRef.current.creatures.find(c => c.id === hitId);
          if (target) {
            const oldHealth = target.health;
            const oldHunger = target.hunger;
            
            const baby = spawnBaby(target, worldRef.current.worldWidth, worldRef.current.worldHeight, target.reproductionCooldown);
            
            // Restore parent stats
            target.health = oldHealth;
            target.hunger = oldHunger;
            
            // Clone shouldn't inherit the parent's current starvation/damage state when spawned by a God Tool
            baby.health = baby.maxHealth;
            baby.hunger = 100;
            
            spawnCreature(worldRef.current, baby);
            pushJournal(worldRef.current, {
              type: 'PLAYER_TOOL', textKey: 'clone', creatureIds: [baby.id],
              data: { name: target.name },
            });
            
            const accum = worldRef.current.analytics.currentSecondAccumulator;
            if (baby.diet === 'CARNIVORE') accum.birthsCarn++;
            else if (baby.diet === 'HERBIVORE') accum.birthsHerb++;
            else if (baby.diet === 'OMNIVORE') accum.birthsOmni++;
            
            audio.playGodTool('CLONE');
            if (!worldRef.current.visualEffects) worldRef.current.visualEffects = [];
            worldRef.current.visualEffects.push({
              id: crypto.randomUUID(),
              type: 'SPAWN',
              x: baby.x,
              y: baby.y,
              timer: 1.0,
              maxTimer: 1.0,
              seed: random()
            });
          }
        }
      }
    }
  };

  const handleGrabStart = (hitId: string, setPointerCapture: () => void) => {
    audio.playGodTool('GRAB');
    worldRef.current.draggedEntityId = hitId;
    const dragged = worldRef.current.creatures.find(c => c.id === hitId);
    if (dragged) dragged.state = 'IDLE';
    setPointerCapture();
  };

  return { handleGodToolClick, handleGrabStart, handleSummon };
}
