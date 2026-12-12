import type { GodTool } from '../../types'
import { useRewardsStore } from '../rewards/useRewardsStore'
import { RESEARCH_LOCKED_GOD_TOOLS, RESEARCH_NODES } from './researchConfig'
import type { ResearchNode } from './researchConfig'

/**
 * researchEffects.ts - turns the owned research ids into concrete bonuses.
 *
 * The pure `researchTotals(unlocks)` is the single place that interprets the
 * effect kinds, so a UI badge, the engine and a test all read the same number.
 */
export interface ResearchTotals {
  /** Extra Active Research pin slots. */
  pins: number
  /** Extra plants seeded into a new sandbox. */
  plants: number
  /** Extra starter creatures seeded into a new sandbox. */
  creatures: number
  /** Radius in terrain cells for the Thicket god tool (1 = 3x3, 2 = 5x5). */
  thicketRadius: number
  /** Extra maximum brush size in the World Builder. */
  brushBonus: number
  tools: Set<GodTool>
  decals: Set<string>
}

const EMPTY_TOTALS: ResearchTotals = {
  pins: 0,
  plants: 0,
  creatures: 0,
  thicketRadius: 1,
  brushBonus: 0,
  tools: new Set(),
  decals: new Set(),
}

export function researchTotals(unlocks: readonly string[]): ResearchTotals {
  if (unlocks.length === 0) return { ...EMPTY_TOTALS, tools: new Set(), decals: new Set() }
  const owned = new Set(unlocks)
  const totals: ResearchTotals = { ...EMPTY_TOTALS, tools: new Set(), decals: new Set() }

  for (const node of RESEARCH_NODES) {
    if (!owned.has(node.id)) continue
    const effect = node.effect
    switch (effect.kind) {
      case 'pin-slot':
        totals.pins += 1
        break
      case 'starter-plants':
        totals.plants += effect.amount
        break
      case 'starter-creature':
        totals.creatures += 1
        break
      case 'god-tool':
        totals.tools.add(effect.tool)
        break
      case 'thicket-radius':
        totals.thicketRadius = 2
        break
      case 'decal':
        totals.decals.add(effect.style)
        break
      case 'world-brush':
        totals.brushBonus += effect.amount
        break
    }
  }
  return totals
}

export function researchNode(id: string): ResearchNode | undefined {
  return RESEARCH_NODES.find((node) => node.id === id)
}

export function isNodeOwned(unlocks: readonly string[], node: ResearchNode): boolean {
  return unlocks.includes(node.id)
}

/** Not owned yet, and its prerequisite (if any) is owned. */
export function isNodeAvailable(unlocks: readonly string[], node: ResearchNode): boolean {
  if (isNodeOwned(unlocks, node)) return false
  return !node.prerequisite || unlocks.includes(node.prerequisite)
}

export function availablePoints(points: number, spent: number): number {
  return Math.max(0, points - spent)
}

export function canAffordNode(balance: number, node: ResearchNode): boolean {
  return balance >= node.cost
}

/**
 * Buys a node, enforcing the prerequisite here as well as in the UI so a
 * stray call can never skip a tier.
 */
export async function purchaseResearchNode(id: string): Promise<boolean> {
  const node = researchNode(id)
  if (!node) return false
  const rewards = useRewardsStore.getState()
  if (!rewards.loaded) await rewards.load()
  const unlocks = useRewardsStore.getState().unlocks
  if (!isNodeAvailable(unlocks, node)) return false
  return useRewardsStore.getState().purchase(node.id, node.cost)
}

/** Snapshot of the effects currently owned. For event-time checks, not per-frame. */
export function currentResearchTotals(): ResearchTotals {
  return researchTotals(useRewardsStore.getState().unlocks)
}

/** God tools that require research stay hidden until their node is owned. */
export function isGodToolUnlocked(tool: GodTool, unlocks: readonly string[] = useRewardsStore.getState().unlocks): boolean {
  if (!RESEARCH_LOCKED_GOD_TOOLS.includes(tool)) return true
  return researchTotals(unlocks).tools.has(tool)
}
