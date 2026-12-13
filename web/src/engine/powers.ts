import type { WorldState } from '../types'
import { canAfford, spendDevotion } from './devotion'
import type { DevotionResource } from './devotion'

/**
 * powers.ts - permanent upgrades bought with devotion.
 *
 * Two branches: Faith (benevolent) and Fear (destructive). A tier needs the
 * one below it, so a god is shaped by the choices they can already afford.
 * Powers are stored on the world (`world.powers`) and survive saves.
 */
export type PowerId =
  | 'kind-hands' | 'deep-roots' | 'divine-harvest'
  | 'war-drums' | 'long-night' | 'warband'

export interface PowerNode {
  id: PowerId
  name: string
  description: string
  /** Plain-language version of the description, for Simple Words mode. */
  simpleDescription?: string
  branch: 'FAITH' | 'FEAR'
  tier: number
  cost: number
  requires?: PowerId
}

export const POWER_NODES: PowerNode[] = [
  {
    id: 'kind-hands', name: 'Kind Hands', branch: 'FAITH', tier: 1, cost: 25,
    description: 'Your Blessing mends 50% more.',
    simpleDescription: 'Your Blessing heals 50% more.',
  },
  {
    id: 'deep-roots', name: 'Deep Roots', branch: 'FAITH', tier: 2, cost: 60, requires: 'kind-hands',
    description: 'Every shrine offering yields one more faith.',
    simpleDescription: 'Shrines give one more faith.',
  },
  {
    id: 'divine-harvest', name: 'Divine Harvest', branch: 'FAITH', tier: 3, cost: 120, requires: 'deep-roots',
    description: 'Your farms grow food twice as fast.',
    simpleDescription: 'Farms grow food twice as fast.',
  },
  {
    id: 'war-drums', name: 'War Drums', branch: 'FEAR', tier: 1, cost: 25,
    description: 'Your war parties batter structures 25% harder.',
    simpleDescription: 'Your fighters hit buildings 25% harder.',
  },
  {
    id: 'long-night', name: 'Long Night', branch: 'FEAR', tier: 2, cost: 60, requires: 'war-drums',
    description: 'Dread keeps its victims panicking three seconds longer.',
    simpleDescription: 'Dread scares creatures for 3 more seconds.',
  },
  {
    id: 'warband', name: 'Warband', branch: 'FEAR', tier: 3, cost: 120, requires: 'long-night',
    description: 'War parties march with one extra warrior.',
    simpleDescription: 'One more fighter joins each war group.',
  },
]

export function hasPower(world: WorldState, id: PowerId): boolean {
  return world.powers?.includes(id) ?? false
}

export function powerNode(id: PowerId): PowerNode | undefined {
  return POWER_NODES.find((node) => node.id === id)
}

export function powerResource(node: PowerNode): DevotionResource {
  return node.branch === 'FAITH' ? 'faith' : 'fear'
}

/** Owned already, out of order, or unaffordable: the panel greys those out. */
export function canBuyPower(world: WorldState, node: PowerNode): boolean {
  if (hasPower(world, node.id)) return false
  if (node.requires && !hasPower(world, node.requires)) return false
  return canAfford(world, powerResource(node), node.cost)
}

export function buyPower(world: WorldState, id: PowerId): boolean {
  const node = powerNode(id)
  if (!node || !canBuyPower(world, node)) return false
  if (!spendDevotion(world, powerResource(node), node.cost)) return false
  world.powers = [...(world.powers ?? []), id]
  return true
}
