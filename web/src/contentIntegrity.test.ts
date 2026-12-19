import { describe, expect, it } from 'vitest'
import { LESSONS } from './engine/lessons'
import { EXPERIMENTS, experimentById } from './engine/experiments'
import { POWER_NODES } from './engine/powers'
import { KNOWLEDGE } from './engine/culture'
import { STRUCTURE_DEFS } from './engine/settlements'
import { RESEARCH_NODES } from './features/research/researchConfig'
import { MILESTONES } from './features/milestones/milestoneDefinitions'
import { SCENARIOS } from './features/scenarios/scenarioDefinitions'
import { SPECIES_CARDS } from './features/collection/speciesCards'
import { MAX_CLUSTERS } from './utils/worldDigest'

/**
 * contentIntegrity.test.ts
 *
 * The content tables are hand-written data: a duplicated id or a dangling
 * cross-reference ships a dead feature with no type error, because ids are
 * plain strings. These checks are the designer's safety net.
 */

const ids = (items: readonly { id: string }[]) => items.map((item) => item.id)

function expectUnique(label: string, values: string[]) {
  expect(new Set(values).size, `${label} ids are unique`).toBe(values.length)
}

describe('content integrity', () => {
  it('keeps every id unique', () => {
    expectUnique('experiments', ids(EXPERIMENTS))
    expectUnique('lessons', ids(LESSONS))
    expectUnique('powers', ids(POWER_NODES))
    expectUnique('research', ids(RESEARCH_NODES))
    expectUnique('milestones', ids(MILESTONES))
    expectUnique('knowledge', ids(KNOWLEDGE))
    expectUnique('scenarios', ids(SCENARIOS))
  })

  it('resolves every cross-reference', () => {
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        expect(experimentById(step.experimentId), `${lesson.id}: experiment ${step.experimentId} exists`).toBeDefined()
      }
    }

    const powerIds = new Set(ids(POWER_NODES))
    for (const node of POWER_NODES) {
      if (node.requires) {
        expect(powerIds.has(node.requires), `${node.id}: requires ${node.requires}`).toBe(true)
      }
      if (node.tier === 1) {
        expect(node.requires, `${node.id}: tier 1 has no prerequisite`).toBeUndefined()
      }
    }

    const researchIds = new Set(ids(RESEARCH_NODES))
    for (const node of RESEARCH_NODES) {
      if (node.prerequisite) {
        expect(researchIds.has(node.prerequisite), `${node.id}: needs ${node.prerequisite}`).toBe(true)
      }
    }
  })

  it('keeps the research prerequisites acyclic', () => {
    const byId = new Map(RESEARCH_NODES.map((node) => [node.id, node]))
    for (const node of RESEARCH_NODES) {
      const seen = new Set<string>([node.id])
      let current = node.prerequisite
      while (current) {
        expect(seen.has(current), `cycle through ${node.id}`).toBe(false)
        seen.add(current)
        current = byId.get(current)?.prerequisite
      }
    }
  })

  it('has one species card per creature cluster', () => {
    expect(SPECIES_CARDS).toHaveLength(MAX_CLUSTERS)
    expect(new Set(SPECIES_CARDS.map((card) => card.key)).size, 'species card keys are unique').toBe(MAX_CLUSTERS)
  })

  it('keeps the structure and power economy sane', () => {
    for (const [type, def] of Object.entries(STRUCTURE_DEFS)) {
      expect(def.woodCost, `${type} wood cost`).toBeGreaterThanOrEqual(0)
      expect(def.stoneCost, `${type} stone cost`).toBeGreaterThanOrEqual(0)
      expect(def.buildTime, `${type} build time`).toBeGreaterThan(0)
      expect(def.maxHealth, `${type} health`).toBeGreaterThan(0)
    }
    for (const node of POWER_NODES) {
      expect(node.cost, `${node.id} cost`).toBeGreaterThan(0)
      expect(node.tier, `${node.id} tier`).toBeGreaterThanOrEqual(1)
    }
  })
})
