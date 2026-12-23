import { EXPLORATION_CONFIG, type KeepsakeId, type PlaceId } from '../../data/collectibles';
import type { Point3 } from '../physics/CollisionWorld';
import type { ProgressSystem } from './ProgressSystem';

export interface KeepsakePlacement {
  readonly id: KeepsakeId;
  readonly x: number;
  /** Height of what it lies on; the ground if left out. */
  readonly y?: number;
  readonly z: number;
}

/** A place is discovered by coming this close to its middle. */
export interface PlaceZone {
  readonly id: PlaceId;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** What there is to find in an area. */
export interface AreaFinds {
  readonly keepsakes: readonly KeepsakePlacement[];
  readonly places: readonly PlaceZone[];
}

export const NO_FINDS: AreaFinds = { keepsakes: [], places: [] };

/** Notices when the player picks up a keepsake or walks into a place not visited before. */
export class ExplorationSystem {
  readonly #finds: AreaFinds;
  readonly #progress: ProgressSystem;

  constructor(finds: AreaFinds, progress: ProgressSystem) {
    this.#finds = finds;
    this.#progress = progress;
  }

  update(player: Point3): void {
    const progress = this.#progress;
    const { pickupRadius, pickupHeight } = EXPLORATION_CONFIG;
    for (const { id, x, y = 0, z } of this.#finds.keepsakes) {
      if (progress.hasKeepsake(id) || Math.abs(player.y - y) > pickupHeight) continue;
      if (Math.hypot(player.x - x, player.z - z) <= pickupRadius) progress.collect(id);
    }
    for (const { id, x, z, radius } of this.#finds.places) {
      if (progress.hasPlace(id)) continue;
      if (Math.hypot(player.x - x, player.z - z) <= radius) progress.discover(id);
    }
  }
}
