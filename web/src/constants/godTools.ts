import type { GodTool } from '../types'

/**
 * Toolbar order, shared by the visual toolbar and the digit hotkeys. Keeping
 * one list means a new tool cannot silently remap every shortcut.
 */
export const GOD_TOOL_ORDER: GodTool[] = [
  'POINTER', 'GRAB', 'SMITE', 'HEAL', 'FEED', 'LURE', 'CLONE', 'THICKET', 'BLOOM',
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
}
