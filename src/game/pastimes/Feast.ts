import { FEAST, FEAST_CONFIG as CONFIG, type BowlDish, type MealKind } from '../../data/feast';
import type { PastimeAction } from '../../data/pastimes';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';
import { Seat, type SeatPlace } from './Seat';

/** A stool that is kept free for a guest, and the table it stands at. */
export interface FeastSpot extends SeatPlace {
  readonly table: {
    readonly x: number;
    readonly z: number;
    /** Of its top. */
    readonly y: number;
    /** How far from its middle the dishes stand round the first one, if not as at a feast. */
    readonly ring?: number;
  };
}

/** How somebody comes to the feast: they have brought something, still have it, or have nothing. */
export type FeastGuest = 'welcome' | 'laden' | 'empty-handed';
export type FeastPhase = 'idle' | 'serving' | 'eating' | 'empty' | 'full';

/**
 * Ăn giỗ: sit down at the table and eat what is put into one's bowl. As soon as it is empty the
 * family puts something else in, until every dish has been tasted. One gets up by walking.
 */
export class Feast implements Pastime {
  readonly id: MealKind['id'];
  readonly target: string;
  readonly total: number;
  /** What there is, in the order in which it is served. */
  readonly dishes: readonly BowlDish[];
  readonly #kind: MealKind;
  readonly #spots: readonly FeastSpot[];
  readonly #emit: OnPastime;
  readonly #guest: () => FeastGuest;
  readonly #seat = new Seat();
  /** Whether the hosts have gone to bed. */
  readonly #isOver: () => boolean;
  #spot: FeastSpot | null = null;
  #phase: FeastPhase = 'idle';
  #timer = 0;
  #chewing = 0;
  /** Which dish is in the bowl, or on its way there. */
  #course = 0;
  #bites = 0;
  #tasted = 0;

  constructor(
    spots: readonly FeastSpot[],
    emit: OnPastime,
    guest: () => FeastGuest = () => 'welcome',
    isOver: () => boolean = () => false,
    kind: MealKind = FEAST,
  ) {
    this.#kind = kind;
    this.id = this.target = kind.id;
    this.dishes = kind.dishes;
    this.total = kind.dishes.length;
    this.#isOver = isOver;
    this.#spots = spots;
    this.#emit = emit;
    this.#guest = guest;
  }

  get active(): boolean {
    return this.#phase !== 'idle';
  }

  get carries(): 'dining' | null {
    return this.active ? 'dining' : null;
  }

  get phase(): FeastPhase {
    return this.#phase;
  }

  get spot(): FeastSpot | null {
    return this.#spot;
  }

  get dish(): BowlDish {
    return this.dishes[this.#course % this.total] ?? 'rice';
  }

  /** From 0 to 1, how far a helping is on its way from the table to the bowl; 1 once it is in. */
  get served(): number {
    return this.#phase === 'serving' ? 1 - this.#timer / CONFIG.serve : 1;
  }

  /** From 1 to 0 while a mouthful is on its way from the bowl to the mouth. */
  get chewing(): number {
    return this.#chewing / CONFIG.chew;
  }

  get action(): PastimeAction | null {
    switch (this.#phase) {
      case 'idle':
        return this.#kind.begins;
      case 'eating':
      case 'full':
        return 'eat';
      case 'serving':
      case 'empty':
        return null;
    }
  }

  get line(): string {
    switch (this.#phase) {
      case 'idle':
      case 'empty':
      case 'serving':
        return this.#tasted === 0 ? this.#guest() : 'more';
      case 'eating':
        return this.dish;
      case 'full':
        return 'full';
    }
  }

  get count(): number {
    return this.#tasted;
  }

  /** How much is left in the bowl. */
  get gauge(): number {
    return this.#phase === 'eating' ? this.#bites / CONFIG.bites : 0;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const spot = riding || this.#isOver() ? null : this.#nearest(player);
    return spot ? away(player, spot) : Infinity;
  }

  interact(player: Performer): void {
    switch (this.#phase) {
      case 'idle': {
        const spot = this.#nearest(player.position);
        if (!spot) return;
        this.#spot = spot;
        this.#seat.take(player, spot);
        [this.#course, this.#tasted, this.#chewing] = [0, 0, 0];
        this.#wait();
        break;
      }
      case 'eating':
        this.#bite();
        break;
      case 'full':
        // There is always room for a little more.
        this.#wait();
        break;
      case 'serving':
      case 'empty':
        break;
    }
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.#phase === 'idle') return;
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return;
    }
    this.#chewing = Math.max(this.#chewing - dt, 0);
    this.#timer = Math.max(this.#timer - dt, 0);
    if (this.#timer > 0) return;
    if (this.#phase === 'empty') {
      this.#phase = 'serving';
      this.#timer = CONFIG.serve;
      this.#emit('serve', this.id);
    } else if (this.#phase === 'serving') {
      this.#phase = 'eating';
      this.#bites = CONFIG.bites;
    }
  }

  /** Up from the table, and onto their feet behind the stool. */
  getUp(player: Performer): void {
    this.#seat.getUp(player);
    this.leave();
  }

  leave(): void {
    this.#phase = 'idle';
    this.#spot = null;
    this.#seat.leave();
  }

  reset(): void {
    this.leave();
  }

  /** With an empty bowl, which somebody sees at once. */
  #wait(): void {
    this.#phase = 'empty';
    this.#timer = CONFIG.refill;
  }

  #bite(): void {
    if (this.#chewing > 0) return;
    this.#chewing = CONFIG.chew;
    this.#bites -= 1;
    this.#emit('eat', this.id);
    if (this.#bites > 0) return;
    this.#course += 1;
    if (this.#tasted === this.total) {
      this.#phase = 'full';
      return;
    }
    this.#tasted += 1;
    if (this.#tasted < this.total) {
      this.#wait();
      return;
    }
    this.#phase = 'full';
    this.#emit('done', this.id);
  }

  #nearest(player: Point3): FeastSpot | null {
    let nearest: FeastSpot | null = null;
    let closest = this.#kind.reach;
    for (const spot of this.#spots) {
      const distance = away(player, spot);
      if (distance <= closest) [nearest, closest] = [spot, distance];
    }
    return nearest;
  }
}
