import { describe, it, vi } from 'vitest'

/**
 * civilization.simulation.test.ts
 *
 * Diagnostic probe: seeds a real starter world and runs it for 20 simulated
 * minutes, printing the civilization state every minute (population, clans,
 * generations, structures and the leading clan's open site). It reports, it
 * does not assert - run with `BALANCE_PROBES=1 npm test`.
 */

vi.mock('./audioEngine', () => ({
  audio: {
    playLevelUp: vi.fn(), playCreatureEvent: vi.fn(), playBGM: vi.fn(),
    stopBGM: vi.fn(), init: vi.fn(), updateTimeOfDay: vi.fn(),
  },
}))

import { simulate } from './simulate'
import { seedStarterWorld } from './starterWorld'
import { createMockWorld } from '../test/factories'
import { SpatialGrid } from './SpatialGrid'
import { initializeTerrain } from './worldRef'
import { clanNest, nearestPlant, settlementStage, STRUCTURE_DEFS } from './settlements'
import type { StructureType, WorldState } from '../types'

declare const process: { env: Record<string, string | undefined> }
const probe = process.env.BALANCE_PROBES ? it : it.skip
const MINUTES = 20

function makeWorld(): WorldState {
  const world = createMockWorld({ worldWidth: 3036, worldHeight: 1706 })
  world.clans = []
  world.structures = []
  world.relations = []
  world.journal = []
  world.lineage = []
  world.devotion = { faith: 0, fear: 0 }
  world.scratchpad.spatialGrid = new SpatialGrid(world.worldWidth, world.worldHeight, 150)
  initializeTerrain(world)
  seedStarterWorld(world)
  return world
}

function leadingClanLine(world: WorldState): string {
  const structures = world.structures ?? []
  const living = (world.clans ?? []).filter((clan) => clan.extinctAt === undefined)
  const lead = [...living].sort((a, b) =>
    structures.filter((s) => s.clanId === b.id).length - structures.filter((s) => s.clanId === a.id).length)[0]
  if (!lead) return 'no living clan'

  const mine = structures.filter((s) => s.clanId === lead.id)
  const site = mine.find((s) => s.progress < 1)
  const nest = clanNest(world, lead.id)
  const plant = nest ? nearestPlant(world, nest.x, nest.y) : undefined
  return `${lead.name} members:${world.creatures.filter((c) => c.clanId === lead.id).length} ` +
    `site:${site ? `${site.type} ${Math.round(site.progress * 100)}% wood:${site.wood} stone:${site.stone ?? 0}` : 'none'} ` +
    `nearestPlant:${nest && plant ? Math.round(Math.hypot(plant.x - nest.x, plant.y - nest.y)) : -1}px ` +
    `stage:${settlementStage(mine).label}`
}

describe('civilization: a starter world grows a city', () => {
  probe('reaches City-state within 20 simulated minutes', () => {
    const world = makeWorld()
    const lines: string[] = []

    for (let step = 0; step < MINUTES * 60 * 60; step++) {
      simulate(world, 1 / 60)
      if (step % (60 * 60) !== 0) continue
      const structures = world.structures ?? []
      const living = (world.clans ?? []).filter((clan) => clan.extinctAt === undefined)
      const byType = (Object.keys(STRUCTURE_DEFS) as StructureType[])
        .map((type) => `${type}:${structures.filter((s) => s.type === type && s.progress >= 1).length}`)
        .join(' ')
      const maxGen = world.creatures.reduce((max, c) => Math.max(max, c.generation), 0)
      const behaviour = new Map<string, number>()
      for (const creature of world.creatures) {
        behaviour.set(creature.behavior, (behaviour.get(creature.behavior) ?? 0) + 1)
      }
      const behaviourText = [...behaviour].map(([key, count]) => `${key}:${count}`).join(' ')
      const immigrants = (world.journal ?? [])
        .filter((entry) => entry.type === 'IMMIGRATION' && entry.t >= world.totalTime - 60).length
      lines.push(`[${Math.round(world.totalTime / 60)}m] pop:${world.creatures.length} clans:${living.length} gen:${maxGen} plants:${world.plants.length} structs:${structures.length} migrants:${immigrants} | ${behaviourText} | ${byType}`)
      lines.push(`    ${leadingClanLine(world)}`)
    }

    console.log(`\n===== CIVILIZATION PROBE =====\n${lines.join('\n')}`)
  }, 300000)
})
