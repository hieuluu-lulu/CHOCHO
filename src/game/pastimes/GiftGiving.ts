import { MathUtils } from 'three';
import { GIFT_CONFIG as CONFIG, GIFTS, type Gift } from '../../data/feast';
import type { PastimeAction } from '../../data/pastimes';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';
import { Seat, type SeatPlace } from './Seat';

/** Where gifts are to be had, and the altar that they are meant for. */
export interface GiftPlaces {
  /** Where one stands in front of a stall. */
  readonly stalls: readonly { readonly x: number; readonly z: number }[];
  /** Where one stands before the altar, and where on it each gift has its place. */
  readonly altar:
    | (SeatPlace & {
        readonly spots: Readonly<
          Record<Gift, { readonly x: number; readonly y: number; readonly z: number }>
        >;
      })
    | null;
}

export type GiftPhase = 'idle' | 'raising' | 'placing' | 'bowing';

const LENGTHS: Readonly<Record<GiftPhase, number>> = {
  idle: 0,
  raising: CONFIG.raise,
  placing: CONFIG.place,
  bowing: CONFIG.bow,
};

/**
 * Đồ cúng: nobody goes to a đám giỗ with empty hands. A basket is taken along from a stall by
 * either landing, and carried over the river while one does whatever else there is to do. At the
 * family's altar it is raised, put down, and three bows are made. There is a next time: another
 * basket may be brought.
 */
export class GiftGiving implements Pastime {
  readonly id = 'gift';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #places: GiftPlaces;
  readonly #emit: OnPastime;
  readonly #seat = new Seat();
  readonly #given = new Set<Gift>();
  #carried: Gift | null = null;
  #phase: GiftPhase = 'idle';
  #time = 0;
  #bows = 0;
  #thanks = 0;
  /** What is in reach. */
  #near: 'stall' | 'altar' | null = null;

  constructor(places: GiftPlaces, emit: OnPastime) {
    this.#places = places;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#phase !== 'idle';
  }

  /** Whoever has a basket along is told where it goes, and thanked for it afterwards. */
  get attended(): boolean {
    return this.#phase === 'idle' && (this.#carried !== null || this.#thanks > 0);
  }

  /** What the player has along, wherever it is while their hands are busy. */
  get carried(): Gift | null {
    return this.#carried;
  }

  get phase(): GiftPhase {
    return this.#phase;
  }

  /** How far through the phase, 0 to 1. */
  get progress(): number {
    const length = LENGTHS[this.#phase];
    return length > 0 ? Math.min(this.#time / length, 1) : 0;
  }

  get altar(): GiftPlaces['altar'] {
    return this.#places.altar;
  }

  /** Whether it stands on the altar. */
  has(gift: Gift): boolean {
    return this.#given.has(gift);
  }

  /** Whether any does. */
  get given(): boolean {
    return this.#given.size > 0;
  }

  get carries(): 'offering' | 'reaching' | 'praying' | null {
    switch (this.#phase) {
      case 'idle':
        return null;
      case 'raising':
        return 'offering';
      case 'placing':
        return 'reaching';
      case 'bowing':
        return 'praying';
    }
  }

  /** How high the basket is raised, or how deep the bow is, 0 to 1. */
  get gesture(): number {
    const share = this.progress;
    if (this.#phase === 'raising')
      return MathUtils.smoothstep(share, 0.15, 0.5) * (1 - MathUtils.smoothstep(share, 0.76, 1));
    return this.#phase === 'bowing' ? Math.sin(share * Math.PI) ** 2 : 0;
  }

  get action(): PastimeAction | null {
    if (this.#phase !== 'idle') return null;
    if (this.#near === 'altar') return 'present';
    return this.#carried ? 'swap' : 'gift';
  }

  /** What they carry, for the words on the button. */
  get target(): string {
    return this.#carried ?? 'none';
  }

  get line(): string {
    if (this.#phase !== 'idle') return this.#phase;
    return this.#carried ?? (this.#thanks > 0 ? 'thanks' : 'choose');
  }

  /** A basket is handed up to whoever sits on a bicycle; before an altar one gets off. */
  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    if (this.#phase !== 'idle') return Infinity;
    let closest = Infinity;
    for (const stall of this.#places.stalls) {
      const distance = away(player, stall);
      if (distance > CONFIG.stall || distance >= closest) continue;
      [this.#near, closest] = ['stall', distance];
    }
    const { altar } = this.#places;
    if (!altar || !this.#carried || riding) return closest;
    const distance = away(player, altar);
    if (distance > CONFIG.altar || distance >= closest) return closest;
    this.#near = 'altar';
    return distance;
  }

  interact(player: Performer): void {
    this.distanceFrom(player.position, false);
    const { altar } = this.#places;
    if (this.#near === 'stall') {
      this.#choose();
      this.#emit('take', this.id);
    } else if (this.#near === 'altar' && altar) {
      this.#seat.take(player, altar);
      this.#bows = 0;
      this.#enter('raising');
      this.#emit('raise', this.id);
    }
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (this.#phase === 'idle') {
      this.#thanks = Math.max(this.#thanks - dt, 0);
      return;
    }
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return;
    }
    this.#time += dt;
    if (this.#time < LENGTHS[this.#phase]) return;
    if (this.#phase === 'raising') this.#enter('placing');
    else if (this.#phase === 'placing') this.#put();
    else {
      this.#bows += 1;
      if (this.#bows < CONFIG.bows) this.#enter('bowing');
      else this.leave();
    }
  }

  /** Whoever breaks off with the basket still in their hands keeps it. */
  leave(): void {
    this.#phase = 'idle';
    this.#time = 0;
    this.#seat.leave();
  }

  /** Wherever the player is put, they have their basket along: nobody has to go back for it. */
  reset(): void {
    this.leave();
    this.#near = null;
  }

  #enter(phase: GiftPhase): void {
    this.#phase = phase;
    this.#time = 0;
  }

  /** It is on the altar now. */
  #put(): void {
    if (this.#carried) this.#given.add(this.#carried);
    this.#carried = null;
    this.#thanks = CONFIG.thanks;
    this.#emit('offer', this.id);
    this.#emit('done', this.id);
    this.#enter('bowing');
  }

  /** The next basket after the one in hand; to begin with, one that is not on the altar yet. */
  #choose(): void {
    const from = this.#carried ? GIFTS.indexOf(this.#carried) + 1 : 0;
    const order = GIFTS.map((_, index) => GIFTS[(from + index) % GIFTS.length] ?? 'sweets');
    this.#carried = this.#carried
      ? (order[0] ?? 'sweets')
      : (order.find((gift) => !this.#given.has(gift)) ?? 'sweets');
  }
}
