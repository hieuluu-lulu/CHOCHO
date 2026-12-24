import { PLANTING_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import type { Bounds, Point3 } from '../physics/CollisionWorld';
import type { OnPastime, Pastime, Performer } from './Pastime';

/**
 * Cấy lúa: a corner of a paddy that is still bare. One wades through it and puts the seedlings
 * into the mud by the handful, until all of it is green. What is planted stays for the visit.
 */
export class RicePlanting implements Pastime {
  readonly id = 'planting';
  readonly carries = null;
  readonly action: PastimeAction = 'plant';
  readonly target = 'seedlings';
  readonly total: number;
  /** Every hill: where it is, and whether it is planted yet. */
  readonly hills: readonly { readonly x: number; readonly z: number }[];
  readonly #planted: Uint8Array;
  readonly #plot: Bounds;
  readonly #emit: OnPastime;
  /** It does not hold anybody: whoever has had enough walks away. */
  readonly active = false;
  /** Result of `#nearest`: reused, so that looking does not allocate. */
  readonly #found = { hill: -1, distance: Infinity };
  #count = 0;
  #rest = 0;
  #inside = false;

  constructor(plot: Bounds, emit: OnPastime) {
    this.#plot = plot;
    this.#emit = emit;
    const { spacing } = CONFIG;
    const columns = Math.floor((plot.maxX - plot.minX) / spacing);
    const rows = Math.floor((plot.maxZ - plot.minZ) / spacing);
    this.hills = Array.from({ length: columns * rows }, (_, index) => ({
      x: plot.minX + ((index % columns) + 0.5) * spacing,
      z: plot.minZ + (Math.floor(index / columns) + 0.5) * spacing,
    }));
    this.total = this.hills.length;
    this.#planted = new Uint8Array(this.total);
  }

  /** Whether somebody stands in the plot, and is told how far it is. */
  get attended(): boolean {
    return this.#inside;
  }

  get count(): number {
    return this.#count;
  }

  get gauge(): number {
    return this.#count / this.total;
  }

  get line(): string {
    if (this.#count >= this.total) return 'done';
    return this.#count === 0 ? 'start' : 'row';
  }

  isPlanted(hill: number): boolean {
    return this.#planted[hill] === 1;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || !this.#holds(player)) return Infinity;
    return this.#nearest(player).distance;
  }

  interact(player: Performer): void {
    if (this.#rest > 0) return;
    let planted = false;
    for (let hand = 0; hand < CONFIG.handful; hand += 1) {
      const { hill } = this.#nearest(player.position);
      if (hill < 0) break;
      this.#planted[hill] = 1;
      this.#count += 1;
      planted = true;
    }
    if (!planted) return;
    this.#rest = CONFIG.rest;
    this.#emit('plant', this.id);
    if (this.#count >= this.total) this.#emit('done', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#inside = this.#holds(player.position);
  }

  leave(): void {
    return;
  }

  reset(): void {
    this.#inside = false;
  }

  #holds({ x, z }: Point3): boolean {
    const { minX, maxX, minZ, maxZ } = this.#plot;
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  }

  /** The nearest bare hill within arm's length; -1 if there is none. */
  #nearest({ x, z }: Point3): { hill: number; distance: number } {
    const nearest = this.#found;
    nearest.hill = -1;
    nearest.distance = Infinity;
    for (let hill = 0; hill < this.total; hill += 1) {
      const spot = this.hills[hill];
      if (!spot || this.#planted[hill] === 1) continue;
      const distance = Math.hypot(spot.x - x, spot.z - z);
      if (distance > CONFIG.reach || distance >= nearest.distance) continue;
      nearest.hill = hill;
      nearest.distance = distance;
    }
    return nearest;
  }
}
