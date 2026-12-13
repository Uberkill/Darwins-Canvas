import { describe, it, expect } from 'vitest'
import { seedStarterWorld, createStarterCreature, starterDrawing } from './starterWorld'
import { initializeTerrain } from './worldRef'
import { createMockWorld } from '../test/factories'

describe('starterWorld', () => {
  it('seeds a living cast, food and lineage', () => {
    const world = createMockWorld()
    seedStarterWorld(world)

    expect(world.creatures).toHaveLength(5)
    expect(world.plants).toHaveLength(24)
    expect(world.lineage).toHaveLength(5)
    expect(world.plants.every((plant) => plant.type === 'PLANT')).toBe(true)

    const diets = world.creatures.map((creature) => creature.diet)
    expect(diets).toContain('HERBIVORE')
    expect(diets).toContain('CARNIVORE')
    expect(diets).toContain('OMNIVORE')
  })

  it('applies research starting bonuses', () => {
    const world = createMockWorld()
    seedStarterWorld(world, { extraPlants: 12, extraCreature: true })

    expect(world.creatures).toHaveLength(6)
    expect(world.plants).toHaveLength(36)
    expect(world.lineage).toHaveLength(6)
  })

  it('keeps every creature inside the world bounds', () => {
    const world = createMockWorld()
    seedStarterWorld(world)
    for (const creature of world.creatures) {
      expect(creature.x).toBeGreaterThanOrEqual(0)
      expect(creature.x).toBeLessThanOrEqual(world.worldWidth)
      expect(creature.y).toBeGreaterThanOrEqual(0)
      expect(creature.y).toBeLessThanOrEqual(world.worldHeight)
    }
  })

  it('builds one creature with the requested traits', () => {
    const world = createMockWorld()
    const creature = createStarterCreature(world, {
      diet: 'CARNIVORE', size: 'LARGE', movement: 'HOPPER', name: 'Fang',
    })
    expect(creature.name).toBe('Fang')
    expect(creature.diet).toBe('CARNIVORE')
    expect(creature.size).toBe('LARGE')
    expect(creature.movement).toBe('HOPPER')
    expect(world.creatures).toContain(creature)
  })

  it('seeds rock for the stone economy when the world has terrain', () => {
    const world = createMockWorld()
    initializeTerrain(world)

    seedStarterWorld(world)

    expect(Array.from(world.scratchpad.terrain!).some((cell) => cell === 3)).toBe(true)
    expect(world.flags.terrainChanged).toBe(true)
  })

  it('never paves rock over water', () => {
    const world = createMockWorld()
    initializeTerrain(world)
    const terrain = world.scratchpad.terrain!
    for (let i = 0; i < terrain.length; i++) terrain[i] = i % 2 === 0 ? 0 : 1
    const before = Uint8Array.from(terrain)

    seedStarterWorld(world)

    for (let i = 0; i < terrain.length; i++) {
      if (before[i] === 0) expect(terrain[i]).toBe(0)
    }
  })

  it('draws a diet-colored placeholder that the browser can load', () => {
    const cases = [
      ['CARNIVORE', '#D84277'],
      ['HERBIVORE', '#00A67C'],
      ['OMNIVORE', '#8E5BD0'],
    ] as const

    for (const [diet, color] of cases) {
      const drawing = starterDrawing(diet)
      // A raw '#' would start a URL fragment and truncate the SVG.
      expect(drawing).not.toContain('#')
      expect(drawing.startsWith('data:image/svg+xml,')).toBe(true)
      expect(decodeURIComponent(drawing.slice(drawing.indexOf(',') + 1))).toContain(color)
    }
  })
})
