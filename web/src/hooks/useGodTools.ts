import { worldRef, TERRAIN_CELL_SIZE } from '../engine/worldRef';
import { random } from '../engine/random';
import { spawnCreature, spawnPlant, killCreature, nextPlantId } from '../engine/entityManager';
import { buildCreature } from '../engine/creatureFactory';
import { spawnBaby } from '../engine/reproduction';
import { getGlobalPopulationCap } from '../constants';
import { preloadImage } from '../renderer/imageCache';
import { audio } from '../engine/audioEngine';
import { pushJournal } from '../engine/journal';
import { useUIStore } from '../store/useUIStore';
import { useEngineStore } from '../store/useEngineStore';
import { currentResearchTotals } from '../features/research/researchEffects';
import { creditFaith, creditFear } from '../engine/settlements';
import { spendDevotion } from '../engine/devotion';
import { GOD_TOOL_COSTS } from '../constants/godTools';
import { hasPower } from '../engine/powers';

/** Radius of the two priced powers: a local miracle, not a map-wide one. */
const POWER_RADIUS = 250;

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

  const handleGodToolClick = (pt: { x: number, y: number }, hitId: string | null, activeTool: string, structureId: string | null = null) => {
    if (activeTool === 'POINTER') {
      if (hitId) {
        audio.playGodTool('POINTER');
        useUIStore.getState().setSelectedCreatureId(hitId);
        useUIStore.getState().setCameraMode('TRACKING');
        useUIStore.getState().setTargetZoom(3.0);
      } else if (structureId) {
        audio.playGodTool('POINTER');
        useUIStore.getState().setSelectedStructureId(structureId);
      } else {
        useUIStore.getState().setSelectedCreatureId(null);
        useUIStore.getState().setSelectedStructureId(null);
      }
    } else if (activeTool === 'SMITE') {
      if (hitId) {
        audio.playGodTool('SMITE');
        const target = worldRef.current.creatures.find(c => c.id === hitId);
        killCreature(worldRef.current, hitId);
        worldRef.current.hoveredEntityId = null;
        if (target) creditFear(worldRef.current, target);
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
          creditFaith(worldRef.current, target);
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
    } else if (activeTool === 'BLOOM') {
      // Plant a small cluster of food around the tap. Uses the monotonic plant
      // id counter: this is a transient entity, never persisted by id.
      audio.playGodTool('FEED');
      const count = 5;
      for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2;
        const distance = 8 + random() * 36;
        const x = Math.max(10, Math.min(worldRef.current.worldWidth - 10, pt.x + Math.cos(angle) * distance));
        const y = Math.max(10, Math.min(worldRef.current.worldHeight - 10, pt.y + Math.sin(angle) * distance));
        spawnPlant(worldRef.current, {
          id: nextPlantId(),
          type: 'PLANT',
          x,
          y,
          growthStage: 1,
          wobblePhase: random() * Math.PI * 2,
        });
      }
      pushJournal(worldRef.current, { type: 'PLAYER_TOOL', textKey: 'bloom' });
    } else if (activeTool === 'THICKET') {
      // Plant cover: paint a block of thicket cells around the tap. Deep
      // Thicket research widens the radius from 3x3 to 5x5.
      const terrain = worldRef.current.scratchpad.terrain;
      const tw = worldRef.current.scratchpad.terrainWidth;
      const th = worldRef.current.scratchpad.terrainHeight;
      if (!terrain || !tw || !th) return;
      const radius = currentResearchTotals().thicketRadius;
      const cx = Math.floor(pt.x / TERRAIN_CELL_SIZE);
      const cy = Math.floor(pt.y / TERRAIN_CELL_SIZE);
      let planted = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const px = cx + dx;
          const py = cy + dy;
          if (px < 0 || px >= tw || py < 0 || py >= th) continue;
          const idx = py * tw + px;
          if (terrain[idx] === 4) continue;
          terrain[idx] = 4;
          planted++;
        }
      }
      if (planted > 0) {
        worldRef.current.flags.terrainChanged = true;
        pushJournal(worldRef.current, { type: 'PLAYER_TOOL', textKey: 'thicket' });
        audio.playUIClick();
      }
    } else if (activeTool === 'BLESS') {
      const cost = GOD_TOOL_COSTS.BLESS;
      if (cost && spendDevotion(worldRef.current, cost.resource, cost.amount)) {
        audio.playGodTool('HEAL');
        for (const c of worldRef.current.creatures) {
          const dx = c.x - pt.x, dy = c.y - pt.y;
          if (dx * dx + dy * dy > POWER_RADIUS * POWER_RADIUS) continue;
          c.health = c.maxHealth;
          c.hunger = Math.min(100, c.hunger + 40);
          c.panicTimer = 0;
        }
        // Fixed offsets, not the PRNG: a blessing must not perturb a seeded run.
        const offsets: [number, number][] = [[40, 0], [-20, 34], [-20, -34]];
        for (const [ox, oy] of offsets) {
          spawnPlant(worldRef.current, {
            id: nextPlantId(),
            type: 'PLANT',
            x: Math.max(10, Math.min(worldRef.current.worldWidth - 10, pt.x + ox)),
            y: Math.max(10, Math.min(worldRef.current.worldHeight - 10, pt.y + oy)),
            growthStage: 1,
            wobblePhase: 0,
          });
        }
        pushJournal(worldRef.current, { type: 'PLAYER_TOOL', textKey: 'bless' });
      }
    } else if (activeTool === 'DREAD') {
      const cost = GOD_TOOL_COSTS.DREAD;
      if (cost && spendDevotion(worldRef.current, cost.resource, cost.amount)) {
        audio.playGodTool('SMITE');
        const panic = 4 + (hasPower(worldRef.current, 'long-night') ? 3 : 0);
        for (const c of worldRef.current.creatures) {
          const dx = c.x - pt.x, dy = c.y - pt.y;
          if (dx * dx + dy * dy > POWER_RADIUS * POWER_RADIUS) continue;
          c.panicTimer = Math.max(c.panicTimer, panic);
        }
        if (!worldRef.current.visualEffects) worldRef.current.visualEffects = [];
        worldRef.current.visualEffects.push({
          id: crypto.randomUUID(), type: 'LIGHTNING',
          x: pt.x, y: pt.y, timer: 0.8, maxTimer: 0.8, seed: random(),
        });
        pushJournal(worldRef.current, { type: 'PLAYER_TOOL', textKey: 'dread' });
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
