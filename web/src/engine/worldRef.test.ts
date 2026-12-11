import { describe, it, expect, vi, beforeEach } from 'vitest';
import { worldRef, updateWorldDimensions, setWorldDimensions, centerCamera, getAutoFitZoom, clampEntitiesToWorld, initializeTerrain, resetAnalytics } from './worldRef';

vi.mock('./random', () => ({
  random: () => 0.5
}));

vi.mock('../constants', async () => {
  const actual = await vi.importActual('../constants');
  return {
    ...actual,
    getWorldWidth: () => 1000,
    getWorldHeight: () => 1000,
    BASE_RENDER_SIZE: 10,
    CAMERA_TILT: 0.5,
  };
});

describe('worldRef', () => {
  beforeEach(() => {
    // Reset state before each test
    worldRef.current.creatures = [];
    worldRef.current.plants = [];
    worldRef.current.worldWidth = 1000;
    worldRef.current.worldHeight = 1000;
    worldRef.current.mapSizeMultiplier = 1;
    worldRef.current.camera = { x: 500, y: 120, zoom: 1.0 };
    worldRef.current.draggedEntityId = null;
    worldRef.current.scratchpad.terrain = new Uint8Array();
    worldRef.current.scratchpad.terrainWidth = 0;
    worldRef.current.scratchpad.terrainHeight = 0;
  });

  it('updateWorldDimensions', () => {
    worldRef.current.mapSizeMultiplier = 2;
    updateWorldDimensions();
    expect(worldRef.current.worldWidth).toBe(2000);
    expect(worldRef.current.worldHeight).toBe(2000);
    expect(worldRef.current.flags.boundsChanged).toBe(true);
    expect(worldRef.current.flags.terrainChanged).toBe(true);
  });

  it('setWorldDimensions', () => {
    setWorldDimensions(3000, 3000);
    expect(worldRef.current.worldWidth).toBe(3000);
    expect(worldRef.current.worldHeight).toBe(3000);
    expect(worldRef.current.flags.boundsChanged).toBe(true);
    expect(worldRef.current.flags.terrainChanged).toBe(true);
  });

  it('centerCamera', () => {
    worldRef.current.worldWidth = 2000;
    worldRef.current.worldHeight = 2000;
    centerCamera();
    expect(worldRef.current.camera.x).toBe(1000);
    expect(worldRef.current.camera.y).toBe(500); // 1000 * 0.5 (CAMERA_TILT)
  });

  it('getAutoFitZoom in headless environment (returns 1.0)', () => {
    // We are running in Node/JSDOM where innerWidth is typical, 
    // let's mock window to simulate browser dimensions
    const originalWindow = globalThis.window;
    // @ts-ignore
    globalThis.window = { innerWidth: 500, innerHeight: 500 };
    worldRef.current.worldWidth = 1000;
    worldRef.current.worldHeight = 1000;
    const zoom = getAutoFitZoom();
    expect(zoom).toBe(1.0); // 500/1000 = 0.5, 500/500 = 1.0. Max is 1.0
    globalThis.window = originalWindow;
  });

  it('clampEntitiesToWorld clamps creature out of bounds', () => {
    worldRef.current.worldWidth = 100;
    worldRef.current.worldHeight = 100;
    const c = { id: 'c1', x: -50, y: 150, renderScale: 1, currentScale: 1 } as any;
    worldRef.current.creatures.push(c);
    
    clampEntitiesToWorld(worldRef.current);
    
    // radius = (10 * 1 * 1)/2 = 5
    // x < 5 => x = 5 + 0.5*20 = 15
    // y > 95 => y = 95 - 0.5*20 = 85
    expect(c.x).toBe(15);
    expect(c.y).toBe(85);
  });

  it('initializeTerrain sets up new array if missing', () => {
    worldRef.current.worldWidth = 200; // 2 cells
    worldRef.current.worldHeight = 200; // 2 cells
    initializeTerrain(worldRef.current);
    
    expect(worldRef.current.scratchpad.terrain).toBeInstanceOf(Uint8Array);
    expect(worldRef.current.scratchpad.terrain!.length).toBe(4);
    expect(worldRef.current.scratchpad.terrainWidth).toBe(2);
    expect(worldRef.current.scratchpad.terrainHeight).toBe(2);
  });

  it('initializeTerrain preserves the top-left layout when resizing', () => {
    worldRef.current.worldWidth = 200; // 2x2
    worldRef.current.worldHeight = 200;
    initializeTerrain(worldRef.current);
    worldRef.current.scratchpad.terrain!.set([0, 2, 3, 4]);

    worldRef.current.worldWidth = 300; // 3x3
    worldRef.current.worldHeight = 300;
    initializeTerrain(worldRef.current);

    const terrain = worldRef.current.scratchpad.terrain!;
    expect(terrain.length).toBe(9);
    // Old cells survive at their original coordinates...
    expect(terrain[0]).toBe(0);
    expect(terrain[1]).toBe(2);
    expect(terrain[3]).toBe(3);
    expect(terrain[4]).toBe(4);
    // ...and new cells default to Dirt.
    expect(terrain[8]).toBe(1);
  });

  it('initializeTerrain keeps the same buffer when dimensions are unchanged', () => {
    worldRef.current.worldWidth = 200;
    worldRef.current.worldHeight = 200;
    initializeTerrain(worldRef.current);
    const buffer = worldRef.current.scratchpad.terrain;

    initializeTerrain(worldRef.current);

    expect(worldRef.current.scratchpad.terrain).toBe(buffer);
  });

  it('clampEntitiesToWorld clamps plants and drops an out-of-bounds dragged entity', () => {
    worldRef.current.worldWidth = 100;
    worldRef.current.worldHeight = 100;
    const dragged = { id: 'd1', x: -20, y: 150, renderScale: 1, currentScale: 1 } as any;
    const plant = { id: 'p1', x: -5, y: 500 } as any;
    worldRef.current.creatures.push(dragged);
    worldRef.current.plants.push(plant);
    worldRef.current.draggedEntityId = 'd1';

    clampEntitiesToWorld(worldRef.current);

    expect(worldRef.current.draggedEntityId).toBeNull();
    expect(plant.x).toBe(60); // 50 + 0.5 * 20
    expect(plant.y).toBe(40); // 50 - 0.5 * 20
  });

  it('resetAnalytics clears history, accumulators and the history timer', () => {
    worldRef.current.analytics.currentSecondAccumulator.birthsHerb = 12;
    worldRef.current.analytics.currentSecondAccumulator.starvationCarn = 3;
    worldRef.current.analytics.history.push({
      time: 1, carnivore: 0, omnivore: 0, herbivore: 1, plant: 0, meat: 0,
      birthsCarn: 0, birthsOmni: 0, birthsHerb: 1,
      starvationCarn: 0, starvationOmni: 0, starvationHerb: 0,
      huntedCarn: 0, huntedOmni: 0, huntedHerb: 0,
      damageCarn: 0, damageOmni: 0, damageHerb: 0,
      caloriesCarn: 0, caloriesOmni: 0, caloriesHerb: 0,
      maxGeneration: 1
    });
    worldRef.current.historyTimer = 0.7;

    resetAnalytics(worldRef.current);

    expect(worldRef.current.analytics.currentSecondAccumulator.birthsHerb).toBe(0);
    expect(worldRef.current.analytics.currentSecondAccumulator.starvationCarn).toBe(0);
    expect(worldRef.current.analytics.history).toHaveLength(0);
    expect(worldRef.current.historyTimer).toBe(0);
  });
});

describe('clampEntitiesToWorld plants', () => {
  it('scatters plants inward from every edge', () => {
    worldRef.current.worldWidth = 1000
    worldRef.current.worldHeight = 1000
    worldRef.current.plants = [
      { id: 'left', x: -10, y: 500 },
      { id: 'right', x: 5000, y: 500 },
      { id: 'top', x: 500, y: -10 },
      { id: 'bottom', x: 500, y: 5000 },
    ] as any

    clampEntitiesToWorld(worldRef.current)

    const [left, right, top, bottom] = worldRef.current.plants
    expect(left.x).toBeGreaterThanOrEqual(50)
    expect(right.x).toBeLessThanOrEqual(950)
    expect(top.y).toBeGreaterThanOrEqual(50)
    expect(bottom.y).toBeLessThanOrEqual(950)
  })
})
