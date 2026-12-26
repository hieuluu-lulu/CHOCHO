import {
  FURNISH_CONFIG as CONFIG,
  FURNISHING_SPOTS,
  choicesAt,
  priceOf,
  type FurnishingId,
  type FurnishingSpot,
} from '../../data/furnishings';
import type { PastimeAction } from '../../data/pastimes';
import type { Point3 } from '../physics/CollisionWorld';
import type { Furnishings } from '../systems/Furnishings';
import type { Purse } from '../systems/Purse';
import { isInside, shareRoom, type HomePlaces } from './HomePlaces';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** What there is to furnish with: the player's `Furnishings` are that. */
export type Decor = Pick<Furnishings, 'placed' | 'owns' | 'add' | 'put'>;
/** Who pays for it: the player's purse. */
export type Payer = Pick<Purse, 'money' | 'spend'>;

/** Whose home it is while friends are in it. */
export interface Hosts {
  /** Whether it is furnished the way a friend has it: then one looks, and changes nothing. */
  readonly visiting: boolean;
}

type Note = 'bought' | 'short' | 'guest';

/**
 * Furnishing the home: at a spot of the room one sees, one after the other, what could stand
 * there. What is theirs already stands there at once; what is not is held up to look at, and can
 * be bought. Whoever walks away leaves the spot as it was, with whatever of theirs stood there last.
 * A guest in the home of a friend is told on the way in whose taste it is, and changes nothing.
 */
export class Furnish implements Pastime {
  readonly id = 'furnish';
  readonly carries = null;
  readonly gauge = null;
  readonly #home: HomePlaces;
  readonly #decor: Decor;
  readonly #purse: Payer;
  readonly #hosts: Hosts;
  readonly #emit: OnPastime;
  /** The spot that is being set about, and what is to be seen there now. */
  #spot: FurnishingSpot | null = null;
  #shown: FurnishingId | null = null;
  /** The spot that could be set about, as of the last look. */
  #near: FurnishingSpot | null = null;
  /** What there is to say about it, and for how much longer. */
  #note: Note | null = null;
  #told = 0;
  /** Whether the player was in the house a step ago. */
  #inside = false;

  constructor(home: HomePlaces, decor: Decor, purse: Payer, hosts: Hosts, emit: OnPastime) {
    this.#home = home;
    this.#decor = decor;
    this.#purse = purse;
    this.#hosts = hosts;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#spot !== null;
  }

  get attended(): boolean {
    return this.#told > 0;
  }

  get action(): PastimeAction {
    return this.active ? 'rearrange' : 'furnish';
  }

  get target(): string {
    return this.#spot ?? this.#near ?? '';
  }

  /** The other key buys what is held up. */
  get other(): PastimeAction | null {
    return this.forSale ? 'buy' : null;
  }

  /** The spot that is being set about; null while none is. */
  get spot(): FurnishingSpot | null {
    return this.#spot;
  }

  /** What is to be seen there meanwhile; null for nothing at all. */
  get shown(): FurnishingId | null {
    return this.#shown;
  }

  /** Whether that is only held up to look at: it is not theirs yet. */
  get forSale(): boolean {
    return this.#spot !== null && this.#shown !== null && !this.#decor.owns(this.#shown);
  }

  get line(): string {
    if (this.#told > 0 && this.#note) return this.#note;
    return this.#shown ?? 'bare';
  }

  /** The money they have, against what it costs. */
  get count(): number | null {
    return this.forSale ? this.#purse.money : null;
  }

  get total(): number | null {
    return this.forSale && this.#shown ? priceOf(this.#shown) : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    if (riding || this.#hosts.visiting || !isInside(this.#home, player)) return Infinity;
    // Whoever is at it stays at it, whatever else is near.
    if (this.active) return 0;
    let nearest = Infinity;
    for (const spot of FURNISHING_SPOTS) {
      const { stand } = this.#home.furnishings[spot];
      const distance = away(player, stand);
      if (distance > CONFIG.reach || distance >= nearest) continue;
      if (!shareRoom(this.#home, player, stand)) continue;
      nearest = distance;
      this.#near = spot;
    }
    return nearest;
  }

  /** Sets about the spot, and sees the next thing there is for it. */
  interact(player: Performer): void {
    if (this.#spot === null) {
      const spot = this.#near;
      if (spot === null || this.#hosts.visiting) return;
      this.#spot = spot;
      this.#shown = this.#decor.placed[spot];
    }
    const spot = this.#spot;
    const choices: readonly (FurnishingId | null)[] = [null, ...choicesAt(spot)];
    this.#shown = choices[(choices.indexOf(this.#shown) + 1) % choices.length] ?? null;
    this.#told = 0;
    // What is theirs stands there for good; the rest goes back when they leave.
    if (this.#shown === null || this.#decor.owns(this.#shown)) this.#decor.put(spot, this.#shown);
    const { x, z } = this.#home.furnishings[spot];
    const { position } = player;
    if (away(position, { x, z }) > 0.2) player.face(Math.atan2(position.x - x, position.z - z));
    this.#emit('take', this.id);
  }

  /** Buys what is held up. */
  interactOther(): void {
    const id = this.#shown;
    if (id === null || !this.forSale) return;
    if (!this.#purse.spend(priceOf(id))) {
      this.#tell('short');
      this.#emit('ask', this.id);
      return;
    }
    this.#decor.add(id);
    this.#tell('bought');
    this.#emit('coins', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#told = Math.max(this.#told - dt, 0);
    const { position } = player;
    const inside = isInside(this.#home, position);
    if (inside && !this.#inside && this.#hosts.visiting) this.#tell('guest');
    this.#inside = inside;
    if (this.#spot === null) return;
    const here = away(position, this.#home.furnishings[this.#spot].stand);
    const elsewhere = FURNISHING_SPOTS.some(
      (spot) => away(position, this.#home.furnishings[spot].stand) < here - CONFIG.nearer,
    );
    if (!inside || this.#hosts.visiting || elsewhere || here > CONFIG.leave) this.leave();
  }

  leave(): void {
    this.#spot = null;
    this.#shown = null;
  }

  reset(): void {
    this.leave();
    this.#told = 0;
    this.#note = null;
    this.#inside = false;
  }

  #tell(note: Note): void {
    this.#note = note;
    this.#told = CONFIG.told;
  }
}
