import { describe, it, expect, beforeEach } from 'vitest'
import { spawnCreature, spawnPlant, spawnStructure, killCreature, killStructure, flushDeadEntities, clearEntities, resetWorld, setEntities } from './entityManager'
import { SpatialGrid } from './SpatialGrid'
import type { WorldState, Creature, Plant } from '../types'

describe('entityManager', () => {
  let world: WorldState
  beforeEach(() => {
    world = {
      creatures: [],
      plants: [],
      visualEffects: [],
      worldWidth: 800,
      worldHeight: 600,
      mapSizeMultiplier: 1,
      totalTime: 0,
      timeOfDay: 0,
      plantSpawnTimer: 0,
      isPaused: false,
      weather: 'CLEAR',
      flags: { boundsChanged: false },
      scratchpad: {
        deletedCreatureIds: new Set(),
        deletedPlantIds: new Set(),
        deletedStructureIds: new Set(),
        spatialGrid: new SpatialGrid(800, 600, 100)
      },
      camera: { x: 0, y: 0, zoom: 1 },
      draggedEntityId: null,
      hoveredEntityId: null,
      activeLure: null,
      analytics: {
        currentSecondAccumulator: {
          birthsCarn: 0, birthsOmni: 0, birthsHerb: 0,
          starvationCarn: 0, starvationOmni: 0, starvationHerb: 0,
          huntedCarn: 0, huntedOmni: 0, huntedHerb: 0,
          damageCarn: 0, damageOmni: 0, damageHerb: 0,
          caloriesCarn: 0, caloriesOmni: 0, caloriesHerb: 0,
        },
        history: []
      },
      historyTimer: 0,
      mouseX: 0,
      mouseY: 0,
      devotion: { faith: 0, fear: 0 },
    }
  })

  it('safely spawns entities', () => {
    const mockCreature = { id: 'c1', x: 0, y: 0 } as Creature
    const mockPlant = { id: 'p1', x: 0, y: 0 } as Plant
    
    spawnCreature(world, mockCreature)
    spawnPlant(world, mockPlant)
    
    expect(world.creatures).toHaveLength(1)
    expect(world.plants).toHaveLength(1)
  })

  it('defers deletion until flush', () => {
    const mockCreature = { id: 'c1', x: 0, y: 0 } as Creature
    spawnCreature(world, mockCreature)
    
    killCreature(world, 'c1')
    
    // Array should not be mutated immediately
    expect(world.creatures).toHaveLength(1)
    expect(world.scratchpad.deletedCreatureIds.has('c1')).toBe(true)
    
    // Mutation happens on flush
    flushDeadEntities(world)
    expect(world.creatures).toHaveLength(0)
    expect(world.scratchpad.deletedCreatureIds.size).toBe(0)
  })

  it('defers structure deletion until flush', () => {
    const structure = {
      id: 's1', type: 'NEST' as const, x: 0, y: 0, clanId: 'c',
      health: 1, maxHealth: 1, progress: 0, wood: 0,
    }
    world.structures = [structure]
    spawnStructure(world, { ...structure, id: 's2' })
    killStructure(world, 's1')

    expect(world.structures).toHaveLength(2)
    flushDeadEntities(world)
    expect(world.structures!.map((s) => s.id)).toEqual(['s2'])
  })

  it('clears all entities safely', () => {
    spawnCreature(world, { id: 'c1', x: 0, y: 0 } as Creature)
    world.draggedEntityId = 'c1'
    
    clearEntities(world)
    
    expect(world.creatures).toHaveLength(0)
    expect(world.draggedEntityId).toBeNull()
  })

  it('mourns a dead bonded partner on flush', () => {
    const a = { id: 'a', x: 0, y: 0, bondId: 'b' } as Creature
    const b = { id: 'b', x: 0, y: 0, bondId: 'a' } as Creature
    spawnCreature(world, a)
    spawnCreature(world, b)

    killCreature(world, 'b')
    flushDeadEntities(world)

    expect(a.bondId).toBeNull()
    expect(a.griefTimer).toBeGreaterThan(0)
  })

  it('resetWorld clears transient AI state and queued migrations', () => {
    world.journal = []
    world.lineage = []
    world.scratchpad.targetLock = new Map([['c1', { ref: { id: 'c1' }, kind: 'HUNTS_MEAT', until: 999 }]]) as never
    world.scratchpad.foodMemory = new Map([['c1', { kind: 'HUNTS_MEAT', x: 1, y: 2 }]]) as never
    world.scratchpad.pendingImmigrations = ['HERBIVORE']
    world.scratchpad.immigrationTimer = 5
    world.plantSpawnTimer = 5

    resetWorld(world)

    // Stale locks hold old Creature objects and can target ghosts after a reload.
    expect(world.scratchpad.targetLock).toBeUndefined()
    expect(world.scratchpad.foodMemory).toBeUndefined()
    expect(world.scratchpad.pendingImmigrations).toEqual([])
    expect(world.scratchpad.immigrationTimer).toBe(0)
    expect(world.plantSpawnTimer).toBe(0)
  })
})

describe('entityManager list operations', () => {
  it('replaces the entity lists and clears pending deletions', () => {
    const world = {
      creatures: [{ id: 'old' }],
      plants: [{ id: 'pold' }],
      draggedEntityId: 'old',
      hoveredEntityId: 'old',
      scratchpad: { deletedCreatureIds: new Set(['old']), deletedPlantIds: new Set(['pold']) },
    } as unknown as WorldState
    const creatures = [{ id: 'new' }] as unknown as Creature[]
    const plants = [{ id: 'pnew' }] as unknown as Plant[]

    setEntities(world, creatures, plants)

    expect(world.creatures).toBe(creatures)
    expect(world.plants).toBe(plants)
    expect(world.scratchpad.deletedCreatureIds.size).toBe(0)
    expect(world.draggedEntityId).toBeNull()
    expect(world.hoveredEntityId).toBeNull()
  })

  it('clears dragged and hovered ids pointing at a removed creature', () => {
    const world = {
      creatures: [{ id: 'dead' }],
      plants: [],
      draggedEntityId: 'dead',
      hoveredEntityId: 'dead',
      scratchpad: { deletedCreatureIds: new Set(['dead']), deletedPlantIds: new Set() },
    } as unknown as WorldState

    flushDeadEntities(world)

    expect(world.creatures).toHaveLength(0)
    expect(world.draggedEntityId).toBeNull()
    expect(world.hoveredEntityId).toBeNull()
  })
})
