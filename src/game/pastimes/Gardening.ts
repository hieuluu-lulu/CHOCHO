import { CROP_IDS, GARDEN_CONFIG as CONFIG, cropOf, type CropId } from '../../data/garden';
import type { PastimeAction } from '../../data/pastimes';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Garden } from '../systems/Garden';
import type { Hosts, Payer } from './Furnish';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** The beds that are tended: the player's `Garden` is that. */
export type Plots = Pick<Garden, 'stateOf' | 'cropAt' | 'nightsLeft' | 'sow' | 'water' | 'harvest'>;

type Note = 'short' | 'full';

/**
 * Làm vườn: the vegetable beds in the yard. A bare one is sown: one looks at one kind of seed
 * after the other, and sows the one that is held up. What grows is watered once a day, and picked
 * when it is ripe, into the basket that goes to the market. Whoever stands at a bed is told how it
 * stands; a guest in the yard of a friend looks, and leaves the beds to whoever they belong to.
 */
export class Gardening implements Pastime {
  readonly id = 'garden';
  readonly carries = null;
  readonly gauge = null;
  readonly #beds: readonly Spot[];
  readonly #plots: Plots;
  readonly #purse: Payer;
  readonly #hosts: Hosts;
  readonly #emit: OnPastime;
  /** The bare bed for which seed is being chosen, and the kind that is held up. */
  #bed: number | null = null;
  #seed: CropId = CROP_IDS[0] ?? 'spinach';
  /** The bed that the player stands at, and whether they sat on a bicycle at the last look. */
  #near: number | null = null;
  #riding = false;
  /** What there is to say about it, and for how much longer. */
  #note: Note | null = null;
  #told = 0;

  constructor(beds: readonly Spot[], plots: Plots, purse: Payer, hosts: Hosts, emit: OnPastime) {
    this.#beds = beds;
    this.#plots = plots;
    this.#purse = purse;
    this.#hosts = hosts;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#bed !== null;
  }

  /** Whoever stands at a bed is told how it stands. */
  get attended(): boolean {
    return this.#told > 0 || (this.#near !== null && !this.#riding);
  }

  get action(): PastimeAction | null {
    if (this.#bed !== null) return 'nextSeed';
    if (this.#near === null || this.#hosts.visiting) return null;
    switch (this.#plots.stateOf(this.#near)) {
      case 'bare':
        return 'seeds';
      case 'thirsty':
        return 'water';
      case 'ripe':
        return 'harvest';
      case 'watered':
        return null;
    }
  }

  /** The crop that it is about; nothing for a bare bed. */
  get target(): string {
    if (this.#bed !== null) return this.#seed;
    return this.#near === null ? '' : (this.#plots.cropAt(this.#near) ?? '');
  }

  /** The other key sows what is held up. */
  get other(): PastimeAction | null {
    return this.active ? 'sow' : null;
  }

  /** The bed for which seed is chosen, and the kind that is held up; null while none is. */
  get bed(): number | null {
    return this.#bed;
  }

  get seed(): CropId | null {
    return this.active ? this.#seed : null;
  }

  get line(): string {
    if (this.#told > 0 && this.#note) return this.#note;
    if (this.#bed !== null) return this.#seed;
    if (this.#hosts.visiting) return 'guest';
    if (this.#near === null) return 'bare';
    const state = this.#plots.stateOf(this.#near);
    if (state !== 'watered') return state;
    return this.#plots.nightsLeft(this.#near) <= 1 ? 'tomorrow' : 'later';
  }

  /** The money they have, against what the seed costs. */
  get count(): number | null {
    return this.active ? this.#purse.money : null;
  }

  get total(): number | null {
    return this.active ? cropOf(this.#seed).seed : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#riding = riding;
    if (riding || this.#hosts.visiting) return Infinity;
    // Whoever chooses seed stays at it, whatever else is near.
    if (this.active) return 0;
    this.#near = this.#bedAt(player);
    const bed = this.#near === null ? undefined : this.#beds[this.#near];
    return bed && this.action !== null ? away(player, bed) : Infinity;
  }

  /** Does what the bed needs; at a bare one it shows the seed there is, one kind after the other. */
  interact(player: Performer): void {
    if (this.#hosts.visiting) return;
    const bed = this.#bed ?? this.#near;
    const spot = bed === null ? undefined : this.#beds[bed];
    if (bed === null || !spot) return;
    const { position } = player;
    if (away(position, spot) > 0.2)
      player.face(Math.atan2(position.x - spot.x, position.z - spot.z));
    if (this.#bed !== null) {
      this.#seed = CROP_IDS[(CROP_IDS.indexOf(this.#seed) + 1) % CROP_IDS.length] ?? this.#seed;
      this.#told = 0;
      this.#emit('take', this.id);
      return;
    }
    switch (this.#plots.stateOf(bed)) {
      case 'bare':
        this.#bed = bed;
        this.#told = 0;
        this.#emit('take', this.id);
        break;
      case 'thirsty':
        if (this.#plots.water(bed)) this.#emit('water', this.id);
        break;
      case 'ripe':
        if (this.#plots.harvest(bed) !== null) this.#emit('harvest', this.id);
        else {
          this.#tell('full');
          this.#emit('ask', this.id);
        }
        break;
      case 'watered':
        break;
    }
  }

  /** Pays for the seed that is held up, and sows it. */
  interactOther(): void {
    const bed = this.#bed;
    if (bed === null) return;
    const { seed } = cropOf(this.#seed);
    if (!this.#purse.spend(seed)) {
      this.#tell('short');
      this.#emit('ask', this.id);
      return;
    }
    this.#plots.sow(bed, this.#seed);
    this.#bed = null;
    this.#emit('sow', this.id);
    if (seed > 0) this.#emit('coins', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#told = Math.max(this.#told - dt, 0);
    const { position } = player;
    const near = this.#bedAt(position);
    this.#near = near;
    const spot = this.#bed === null ? undefined : this.#beds[this.#bed];
    if (this.#bed === null || !spot) return;
    const here = away(position, spot);
    const other = near === null || near === this.#bed ? undefined : this.#beds[near];
    const elsewhere = other !== undefined && away(position, other) < here - CONFIG.nearer;
    const sown = this.#plots.stateOf(this.#bed) !== 'bare';
    if (this.#hosts.visiting || sown || elsewhere || here > CONFIG.leave) this.leave();
  }

  leave(): void {
    this.#bed = null;
  }

  reset(): void {
    this.leave();
    this.#near = null;
    this.#riding = false;
    this.#told = 0;
    this.#note = null;
  }

  /** The bed whose middle is in reach, and nearest. */
  #bedAt(player: Point3): number | null {
    let nearest: number = CONFIG.reach;
    let found: number | null = null;
    for (const [index, bed] of this.#beds.entries()) {
      const distance = away(player, bed);
      if (distance > nearest) continue;
      nearest = distance;
      found = index;
    }
    return found;
  }

  #tell(note: Note): void {
    this.#note = note;
    this.#told = CONFIG.told;
  }
}
