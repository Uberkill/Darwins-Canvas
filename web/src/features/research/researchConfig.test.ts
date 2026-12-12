import { describe, expect, it } from 'vitest'
import {
  RESEARCH_LOCKED_DECALS, RESEARCH_LOCKED_GOD_TOOLS, RESEARCH_NODES, RESEARCH_TIER_LABELS,
} from './researchConfig'

describe('researchConfig', () => {
  it('has unique node ids', () => {
    const ids = RESEARCH_NODES.map((node) => node.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('points every prerequisite at an existing earlier node', () => {
    for (const node of RESEARCH_NODES) {
      if (!node.prerequisite) continue
      const prerequisite = RESEARCH_NODES.find((candidate) => candidate.id === node.prerequisite)
      expect(prerequisite, `${node.id} requires ${node.prerequisite}`).toBeDefined()
      expect(prerequisite!.tier).toBeLessThanOrEqual(node.tier)
    }
  })

  it('gives every node a positive cost, a description and a tier label', () => {
    for (const node of RESEARCH_NODES) {
      expect(node.cost).toBeGreaterThan(0)
      expect(node.description.length).toBeGreaterThan(0)
      expect(RESEARCH_TIER_LABELS[node.tier]).toBeTruthy()
    }
  })

  it('has at least one node in every tier', () => {
    for (const tier of [1, 2, 3] as const) {
      expect(RESEARCH_NODES.some((node) => node.tier === tier)).toBe(true)
    }
  })

  it('locks only what a node actually unlocks', () => {
    for (const tool of RESEARCH_LOCKED_GOD_TOOLS) {
      expect(RESEARCH_NODES.some((node) => node.effect.kind === 'god-tool' && node.effect.tool === tool)).toBe(true)
    }
    for (const [style, id] of Object.entries(RESEARCH_LOCKED_DECALS)) {
      const node = RESEARCH_NODES.find((candidate) => candidate.id === id)
      expect(node?.effect).toEqual({ kind: 'decal', style })
    }
  })
})
