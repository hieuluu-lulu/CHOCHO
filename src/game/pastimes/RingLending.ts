import type { PastimeAction } from '../../data/pastimes';
import { RING_LENDING_CONFIG as CONFIG } from '../../data/pastimes';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import type { Exchange } from './Exchange';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';

/** Where one bathes. */
export interface BathingPlaces {
  /** Where one stands before whoever lends the swim rings. */
  readonly rings: Spot;
  /** The end of the jetty that one jumps from. */
  readonly jetty: Spot;
  /** Nobody takes a swim ring farther inland than this: the sea lies in the direction of +X. */
  readonly inland: number;
}

/**
 * Mượn phao: at the rack one is lent a swim ring, wears it round the waist into the sea, and
 * brings it back; it costs nothing. Whoever leaves the beach with it has handed it in on the way.
 */
export class RingLending implements Pastime {
  readonly id = 'swim-ring';
  readonly target = 'swim-ring';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #places: BathingPlaces;
  /** Whether the player already has something on their back. */
  readonly #isLaden: () => boolean;
  readonly #isAfloat: () => boolean;
  readonly #exchange: Exchange;
  readonly #emit: OnPastime;
  #worn = false;
  /** Seconds in deep water with it, and for how much longer something is said of it. */
  #floated = 0;
  #telling = 0;
  #line: 'lent' | 'float' | 'back' = 'lent';

  constructor(
    places: BathingPlaces,
    isLaden: () => boolean,
    isAfloat: () => boolean,
    exchange: Exchange,
    emit: OnPastime,
  ) {
    this.#places = places;
    this.#isLaden = isLaden;
    this.#isAfloat = isAfloat;
    this.#exchange = exchange;
    this.#emit = emit;
  }

  /** Whether the player has a swim ring round their waist. */
  get worn(): boolean {
    return this.#worn;
  }

  get active(): boolean {
    return this.#exchange.isFor(this);
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  get attended(): boolean {
    return this.#telling > 0;
  }

  get action(): PastimeAction | null {
    if (this.active) return null;
    return this.#worn ? 'returnRing' : 'borrowRing';
  }

  get line(): string {
    return this.active ? 'deal' : this.#line;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const { rings } = this.#places;
    if (riding || this.#isLaden() || this.#exchange.isDeserted(rings)) return Infinity;
    const distance = away(player, rings);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (this.active) return;
    const back = this.#worn;
    this.#telling = 0;
    this.#exchange.begin(this, player, this.#places.rings, [
      {
        goods: 'ring',
        from: back ? 'player' : 'dealer',
        taken: () => {
          this.#worn = !back;
          this.#floated = 0;
          this.#tell(back ? 'back' : 'lent');
          this.#emit('take', this.id);
        },
      },
    ]);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.active) {
      this.#exchange.step(dt, player, steering);
      return;
    }
    this.#telling = Math.max(this.#telling - dt, 0);
    if (!this.#worn) return;
    if (player.position.x < this.#places.inland) {
      this.#worn = false;
      return;
    }
    if (!this.#isAfloat()) return;
    const before = this.#floated;
    this.#floated += dt;
    if (before === 0) this.#tell('float');
    if (before < CONFIG.enough && this.#floated >= CONFIG.enough) this.#emit('done', this.id);
  }

  leave(): void {
    if (this.active) this.#exchange.leave();
  }

  /** Whoever is put elsewhere is not at the beach any more, and update() sees to the ring. */
  reset(): void {
    this.leave();
    this.#telling = 0;
  }

  #tell(line: 'lent' | 'float' | 'back'): void {
    this.#line = line;
    this.#telling = CONFIG.telling;
  }
}
