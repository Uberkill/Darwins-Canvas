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
export type PowerId = 'kind-hands' | 'deep-roots' | 'war-drums' | 'long-night'

export interface PowerNode {
  id: PowerId
  name: string
  description: string
  branch: 'FAITH' | 'FEAR'
  tier: number
  cost: number
  requires?: PowerId
}

export const POWER_NODES: PowerNode[] = [
  {
    id: 'kind-hands', name: 'Kind Hands', branch: 'FAITH', tier: 1, cost: 25,
    description: 'Your Blessing mends 50% more.',
  },
  {
    id: 'deep-roots', name: 'Deep Roots', branch: 'FAITH', tier: 2, cost: 60, requires: 'kind-hands',
    description: 'Every shrine offering yields one more faith.',
  },
  {
    id: 'war-drums', name: 'War Drums', branch: 'FEAR', tier: 1, cost: 25,
    description: 'Your war parties batter structures 25% harder.',
  },
  {
    id: 'long-night', name: 'Long Night', branch: 'FEAR', tier: 2, cost: 60, requires: 'war-drums',
    description: 'Dread keeps its victims panicking three seconds longer.',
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
