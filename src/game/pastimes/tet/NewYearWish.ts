import type { PastimeAction } from '../../../data/pastimes';
import { TET_CONFIG, WISHES } from '../../../data/tet';
import { restingArms } from '../../entities/Figure/dealPoses';
import type { Spot } from '../../navigation/Spot';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Purse } from '../../systems/Purse';
import type { Dealer, Exchange } from '../Exchange';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import { Seat, type SeatPlace } from '../Seat';

const CONFIG = TET_CONFIG.wish;
const AT_REST = restingArms();

/** An old person of the village; a `Folk` is one. */
export interface Elder extends Dealer {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Whether they keep their stool. */
  readonly seated: boolean;
  /** Whether they are out in the village, and not on their way home or in bed. */
  readonly atWork: boolean;
  readonly placement: { readonly seed: number };
}

export interface WishSources {
  readonly elders: readonly Elder[];
  readonly purse: Pick<Purse, 'hasWished' | 'wish'>;
  readonly exchange: Exchange;
  /** Whether it is Tết. */
  readonly open: () => boolean;
  /** Which day it is in the village: every day everybody is wished well once. */
  readonly day: () => number;
  /** Where one stands to bow to somebody, who comes from over there. */
  readonly placeBefore: (elder: Elder, from: Spot) => SeatPlace;
  readonly emit: OnPastime;
}

/**
 * Chúc Tết: with folded arms and a bow one wishes an old person a long life. They have something
 * to wish in return, and a red envelope: lì xì, with a new note in it for luck.
 */
export class NewYearWish implements Pastime {
  readonly id = 'wish';
  readonly target = 'elder';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #sources: WishSources;
  readonly #seat = new Seat();
  #elder: Elder | null = null;
  #place: SeatPlace | null = null;
  /** Since the bow began; and for how much longer the old person's wish is told, and which. */
  #time = 0;
  #telling = 0;
  #wish = 0;

  constructor(sources: WishSources) {
    this.#sources = sources;
  }

  get active(): boolean {
    return this.#elder !== null;
  }

  get attended(): boolean {
    return this.#telling > 0;
  }

  /** Whether the player bows just now, before anything goes from hand to hand. */
  get #bowing(): boolean {
    return this.#elder !== null && !this.#sources.exchange.isFor(this);
  }

  get carries(): 'standing' | 'wishing' | null {
    if (this.#elder === null) return null;
    return this.#bowing ? 'wishing' : 'standing';
  }

  /** How deep the bow is, 0 to 1. */
  get gesture(): number {
    if (!this.#bowing) return 0;
    return Math.sin(Math.min(this.#time / CONFIG.bow, 1) * Math.PI) ** 2;
  }

  get action(): PastimeAction | null {
    return this.active ? null : 'wish';
  }

  get line(): string {
    return this.#telling > 0 ? `told-${String(this.#wish + 1)}` : 'bow';
  }

  /** Those who have not been wished well today. */
  get left(): readonly Elder[] {
    const { elders, purse, open, day } = this.#sources;
    if (!open()) return [];
    return elders.filter((elder) => elder.atWork && !purse.hasWished(day(), elder.placement.seed));
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.active || this.#sources.exchange.open) return Infinity;
    return this.#nearest(player)?.distance ?? Infinity;
  }

  interact(player: Performer): void {
    if (this.active) return;
    const elder = this.#nearest(player.position)?.elder;
    if (!elder) return;
    this.#place = this.#sources.placeBefore(elder, player.position);
    this.#elder = elder;
    this.#time = 0;
    this.#telling = 0;
    this.#seat.take(player, this.#place);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#telling = Math.max(this.#telling - dt, 0);
    const elder = this.#elder;
    if (!elder) return;
    const { exchange } = this.#sources;
    if (exchange.isFor(this)) {
      exchange.step(dt, player, steering);
      if (!exchange.isFor(this)) this.#elder = null;
      return;
    }
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return;
    }
    // They look up from what they were doing.
    elder.deal(AT_REST);
    if (!this.#seat.settled) return;
    this.#time += dt;
    if (this.#time >= CONFIG.bow && this.#place) this.#receive(player, elder, this.#place);
  }

  leave(): void {
    if (this.#sources.exchange.isFor(this)) this.#sources.exchange.leave();
    this.#seat.leave();
    this.#elder = null;
  }

  reset(): void {
    this.leave();
    this.#telling = 0;
  }

  #nearest({ x, z }: { readonly x: number; readonly z: number }): {
    readonly elder: Elder;
    readonly distance: number;
  } | null {
    let found: { elder: Elder; distance: number } | null = null;
    const { elders, purse, open, day } = this.#sources;
    if (!open()) return null;
    for (const elder of elders) {
      const distance = away({ x, z }, elder);
      if (distance > CONFIG.reach || distance >= (found?.distance ?? Infinity)) continue;
      if (!elder.atWork || purse.hasWished(day(), elder.placement.seed)) continue;
      found = { elder, distance };
    }
    return found;
  }

  /** The envelope comes out of a pocket. */
  #receive(player: Performer, elder: Elder, place: SeatPlace): void {
    const { seed } = elder.placement;
    const { notes } = CONFIG;
    const { purse, exchange, day, emit } = this.#sources;
    const amount = notes[seed % notes.length] ?? notes[0];
    const today = day();
    this.#seat.leave();
    exchange.begin(
      this,
      player,
      place,
      [
        {
          ...{ goods: 'lixi', from: 'dealer', pause: 0.25 },
          taken: () => {
            purse.wish(today, seed, amount);
            this.#wish = seed % WISHES;
            this.#telling = CONFIG.told;
            emit('take', this.id);
            emit('done', this.id);
          },
        },
      ],
      { dealer: elder, place },
    );
  }
}
