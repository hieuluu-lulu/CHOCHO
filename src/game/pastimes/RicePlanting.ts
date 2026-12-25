import { PLANTING_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import { EXCHANGE_CONFIG as PACE, PLANTING_WAGE as WAGE } from '../../data/work';
import type { Spot } from '../navigation/Spot';
import type { Bounds, Point3 } from '../physics/CollisionWorld';
import type { Exchange } from './Exchange';
import {
  away,
  type Earner,
  type OnPastime,
  type Pastime,
  type Performer,
  type Steering,
} from './Pastime';

/** A plot that is planted for wages, and where whoever it belongs to waits with them. */
export interface PlantingPlaces {
  readonly plot: Bounds;
  readonly farmer: Spot;
}

/**
 * Cấy lúa: a corner of a paddy that is still bare. One wades through it and puts the seedlings
 * into the mud by the handful, until all of it is green, and gets one's wages from the farmer on
 * the bund. Whoever comes back from somewhere else finds the next plot to be done.
 */
export class RicePlanting implements Pastime {
  readonly id = 'planting';
  readonly target = 'seedlings';
  readonly total: number;
  /** Every hill: where it is, and whether it is planted yet. */
  readonly hills: readonly { readonly x: number; readonly z: number }[];
  readonly #planted: Uint8Array;
  readonly #plot: Bounds;
  readonly #farmer: Spot;
  readonly #earner: Earner;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  /** Result of `#nearest`: reused, so that looking does not allocate. */
  readonly #found = { hill: -1, distance: Infinity };
  #count = 0;
  #rest = 0;
  #inside = false;
  /** Whether the wages for it are still to be fetched, and for how long they are thought of. */
  #owed = false;
  #due = 0;
  #thanks = 0;

  constructor(
    { plot, farmer }: PlantingPlaces,
    earner: Earner,
    exchange: Exchange,
    emit: OnPastime,
  ) {
    this.#plot = plot;
    this.#farmer = farmer;
    this.#earner = earner;
    this.#exchange = exchange;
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
    this.resume();
  }

  /** Goes on from what is remembered: a plot that has not been paid for yet, or a bare one. */
  resume(): void {
    this.#owed = this.#earner.jobs.planted;
    this.#due = this.#owed ? WAGE.due : 0;
    this.#thanks = 0;
    this.#count = this.#owed ? this.total : 0;
    this.#planted.fill(this.#owed ? 1 : 0);
  }

  /** Planting does not hold anybody: whoever has had enough walks away. */
  get active(): boolean {
    return this.#exchange.isFor(this);
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  /** Whether somebody stands in the plot, and is told how far it is, or has wages to fetch. */
  get attended(): boolean {
    return this.#inside || this.#due > 0 || this.#thanks > 0;
  }

  /** Where the wages are to be had, for a while after the work is done; null with none owed. */
  get wages(): Spot | null {
    return this.#owed && this.#due > 0 ? this.#farmer : null;
  }

  get action(): PastimeAction | null {
    if (this.active) return null;
    return this.#owed ? 'wages' : 'plant';
  }

  get amount(): number | null {
    return this.action === 'wages' ? WAGE.pay : null;
  }

  get count(): number {
    return this.#count;
  }

  get gauge(): number {
    return this.#count / this.total;
  }

  get line(): string {
    if (this.#thanks > 0) return 'paid';
    if (this.active) return 'deal';
    if (this.#count >= this.total) return 'done';
    return this.#count === 0 ? 'start' : 'row';
  }

  /** Whether there is still something to plant. */
  get open(): boolean {
    return this.#count < this.total;
  }

  isPlanted(hill: number): boolean {
    return this.#planted[hill] === 1;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (this.#owed) {
      const distance = away(player, this.#farmer);
      const open = !this.#exchange.isDeserted(this.#farmer);
      return open && distance <= WAGE.reach ? distance : Infinity;
    }
    if (riding || !this.#holds(player)) return Infinity;
    return this.#nearest(player).distance;
  }

  interact(player: Performer): void {
    if (this.active) return;
    if (this.#owed) {
      this.#collect(player);
      return;
    }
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
    if (this.open) return;
    this.#owed = true;
    this.#due = WAGE.due;
    this.#earner.note({ planted: true });
    this.#emit('done', this.id);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.active) {
      this.#exchange.step(dt, player, steering);
      return;
    }
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#due = Math.max(this.#due - dt, 0);
    this.#thanks = Math.max(this.#thanks - dt, 0);
    this.#inside = this.#holds(player.position);
    if (this.open || this.#owed || this.#inside || this.#awayFrom(player.position) < WAGE.away)
      return;
    this.#planted.fill(0);
    this.#count = 0;
  }

  leave(): void {
    if (this.active) this.#exchange.leave();
  }

  reset(): void {
    this.leave();
    this.#inside = false;
  }

  /** The farmer counts it out. */
  #collect(player: Performer): void {
    this.#exchange.begin(this, player, this.#farmer, [
      {
        goods: 'notes',
        amount: WAGE.pay,
        from: 'dealer',
        pause: PACE.count,
        taken: () => {
          this.#owed = false;
          this.#due = 0;
          this.#thanks = WAGE.thanks;
          this.#earner.earn('planting', WAGE.pay);
          this.#emit('coins', this.id);
        },
      },
    ]);
  }

  #holds({ x, z }: Point3): boolean {
    const { minX, maxX, minZ, maxZ } = this.#plot;
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  }

  #awayFrom({ x, z }: Point3): number {
    const { minX, maxX, minZ, maxZ } = this.#plot;
    return Math.hypot(x - (minX + maxX) / 2, z - (minZ + maxZ) / 2);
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
