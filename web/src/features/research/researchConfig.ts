import type { GodTool } from '../../types'

/**
 * researchConfig.ts - the declarative research tree.
 *
 * Every node spends Research Points on something the game actually uses:
 * a god tool, a habitat upgrade, a creation decal, an extra research pin or a
 * starting bonus. The rewards store already tracks `points`, `spent` and
 * `unlocks` idempotently, so a node is "owned" simply by being in `unlocks`.
 */

export type ResearchIcon =
  | 'sprout'
  | 'target'
  | 'paw'
  | 'flower'
  | 'trees'
  | 'eye'
  | 'smile'
  | 'brush'

export type ResearchEffect =
  | { kind: 'pin-slot' }
  | { kind: 'starter-plants'; amount: number }
  | { kind: 'starter-creature' }
  | { kind: 'god-tool'; tool: GodTool }
  | { kind: 'thicket-radius' }
  | { kind: 'decal'; style: string }
  | { kind: 'world-brush'; amount: number }

export interface ResearchNode {
  /** Unlock id, stored in the rewards `unlocks` list. */
  id: string
  name: string
  description: string
  tier: 1 | 2 | 3
  cost: number
  /** Node id that must be owned first. */
  prerequisite?: string
  effect: ResearchEffect
  icon: ResearchIcon
}

/**
 * God tools hidden until their research node is bought. Base tools are always
 * available; only tools that never shipped before may appear here.
 */
export const RESEARCH_LOCKED_GOD_TOOLS: GodTool[] = ['BLOOM']

/** Creation decals hidden until their research node is bought. */
export const RESEARCH_LOCKED_DECALS: Record<string, string> = {
  THERMAL_EYE: 'research:thermal-eye',
  TUSK_JAW: 'research:tusk-jaw',
}

export const RESEARCH_NODES: ResearchNode[] = [
  {
    id: 'research:fertile-start',
    name: 'Fertile Start',
    description: 'New sandboxes open with 12 extra plants, so the first creatures find food sooner.',
    tier: 1,
    cost: 30,
    effect: { kind: 'starter-plants', amount: 12 },
    icon: 'sprout',
  },
  {
    id: 'research:field-notebook',
    name: 'Field Notebook',
    description: 'Adds a fourth slot to Active Research, so one more creature can be pinned.',
    tier: 1,
    cost: 40,
    effect: { kind: 'pin-slot' },
    icon: 'target',
  },
  {
    id: 'research:pack-bond',
    name: 'Pack Bond',
    description: 'New sandboxes open with one extra starter creature in the founding cast.',
    tier: 1,
    cost: 50,
    effect: { kind: 'starter-creature' },
    icon: 'paw',
  },
  {
    id: 'research:bloom-tool',
    name: 'Bloom Tool',
    description: 'Unlocks the Bloom god tool: tap the terrarium to plant a small cluster of food.',
    tier: 2,
    cost: 60,
    prerequisite: 'research:fertile-start',
    effect: { kind: 'god-tool', tool: 'BLOOM' },
    icon: 'flower',
  },
  {
    id: 'research:deep-thicket',
    name: 'Deep Thicket',
    description: 'The Thicket brush paints a 5x5 block of cover instead of 3x3.',
    tier: 2,
    cost: 60,
    prerequisite: 'research:fertile-start',
    effect: { kind: 'thicket-radius' },
    icon: 'trees',
  },
  {
    id: 'research:thermal-eye',
    name: 'Thermal Eye',
    description: 'Unlocks the Thermal Eye decal in the Creation Lab: better sight, a little bravery.',
    tier: 2,
    cost: 60,
    prerequisite: 'research:field-notebook',
    effect: { kind: 'decal', style: 'THERMAL_EYE' },
    icon: 'eye',
  },
  {
    id: 'research:tusk-jaw',
    name: 'Tusk Jaw',
    description: 'Unlocks the Tusk Jaw decal in the Creation Lab: more damage, slightly slower.',
    tier: 2,
    cost: 60,
    prerequisite: 'research:field-notebook',
    effect: { kind: 'decal', style: 'TUSK_JAW' },
    icon: 'smile',
  },
  {
    id: 'research:cartographer',
    name: 'Cartographer',
    description: 'The terrain brush in the World Builder reaches size 12 instead of 8.',
    tier: 3,
    cost: 90,
    prerequisite: 'research:deep-thicket',
    effect: { kind: 'world-brush', amount: 4 },
    icon: 'brush',
  },
]

export const RESEARCH_TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Tier 1 - Field Kit',
  2: 'Tier 2 - Specialisation',
  3: 'Tier 3 - Mastery',
}
