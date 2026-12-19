import type { WorldState } from '../../types';
import { pickCreatureAt, pickStructureAt } from '../hitTest';

export class InteractionSystem {
  /**
   * Updates hit detection for mouse hovering.
   * Runs exactly once per frame (not tied to physics timestep).
   *
   * Uses the shared picker so hover and tap always agree on which creature is
   * under the pointer; structures are the fallback target under it.
   */
  static update(world: WorldState) {
    const creature = pickCreatureAt(world, world.mouseX, world.mouseY);
    world.hoveredEntityId = creature?.id ?? pickStructureAt(world, world.mouseX, world.mouseY)?.id ?? null;
  }
}
