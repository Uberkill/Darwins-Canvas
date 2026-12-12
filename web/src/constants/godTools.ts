import type { GodTool } from '../types'
import type { DevotionResource } from '../engine/devotion'

/**
 * Toolbar order, shared by the visual toolbar and the digit hotkeys. Keeping
 * one list means a new tool cannot silently remap every shortcut.
 */
export const GOD_TOOL_ORDER: GodTool[] = [
  'POINTER', 'GRAB', 'SMITE', 'HEAL', 'FEED', 'LURE', 'CLONE', 'THICKET', 'BLOOM', 'BLESS', 'DREAD',
]

export const GOD_TOOL_LABELS: Record<GodTool, string> = {
  POINTER: 'Pointer',
  GRAB: 'Grab',
  SMITE: 'Smite',
  HEAL: 'Heal',
  FEED: 'Feed',
  LURE: 'Lure',
  CLONE: 'Clone',
  THICKET: 'Thicket',
  BLOOM: 'Bloom',
  BLESS: 'Bless',
  DREAD: 'Dread',
}

export interface GodToolCost {
  resource: DevotionResource
  amount: number
}

/** Powers paid from devotion; every other tool stays free. */
export const GOD_TOOL_COSTS: Partial<Record<GodTool, GodToolCost>> = {
  BLESS: { resource: 'faith', amount: 10 },
  DREAD: { resource: 'fear', amount: 10 },
}
