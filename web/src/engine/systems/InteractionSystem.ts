import type { WorldState } from '../../types';
import { pickCreatureAt } from '../hitTest';

export class InteractionSystem {
  /**
   * Updates hit detection for mouse hovering.
   * Runs exactly once per frame (not tied to physics timestep).
   *
   * Uses the shared picker so hover and tap always agree on which creature is
   * under the pointer.
   */
  static update(world: WorldState) {
    world.hoveredEntityId = pickCreatureAt(world, world.mouseX, world.mouseY)?.id ?? null;
  }
}
