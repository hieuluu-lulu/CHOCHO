import type { PastimeAction } from '../../../data/pastimes';
import { CAKE_STEPS, TET_CONFIG, type CakeStep } from '../../../data/tet';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import { Seat, type SeatPlace } from '../Seat';

const CONFIG = TET_CONFIG.cake;

export interface CakeSources {
  readonly seats: readonly Stand[];
  /** Whether a friend sits there already. */
  readonly taken: (seat: Stand) => boolean;
  /** How high the mat is above the ground of the yard. */
  readonly mat: number;
  readonly floorAt: (x: number, z: number) => number;
  /** Whether it is Tết, and somebody is still there. */
  readonly open: () => boolean;
  readonly emit: OnPastime;
}

/**
 * Gói bánh chưng: on the mat before the communal house, with those who wrap cakes there. The
 * leaves are laid crosswise, then rice, beans, pork, beans and rice again; they are folded over
 * and tied, and into the pot it goes.
 */
export class CakeWrapping implements Pastime {
  readonly id = 'cake';
  readonly target = 'cake';
  readonly total = CAKE_STEPS.length;
  readonly gauge = null;
  readonly #sources: CakeSources;
  readonly #seat = new Seat();
  #place: SeatPlace | null = null;
  /** How much of the cake is done, and since when the last thing is on its way into it. */
  #laid = 0;
  #since = Infinity;
  /** Since the cake was thrown; null while there is none in the air. */
  #flown: number | null = null;
  #telling = 0;
  /** How many the player has wrapped. */
  #made = 0;

  constructor(sources: CakeSources) {
    this.#sources = sources;
  }

  get active(): boolean {
    return this.#place !== null;
  }

  get attended(): boolean {
    return this.#telling > 0;
  }

  get carries(): 'wrapping' | null {
    return this.active ? 'wrapping' : null;
  }

  /** Where the player sits; null while they do not. */
  get place(): SeatPlace | null {
    return this.#place;
  }

  /** What has been laid into the leaves so far, and the last of it how far, 0 to 1. */
  get laid(): number {
    return this.#laid;
  }

  get progress(): number {
    return Math.min(this.#since / CONFIG.step, 1);
  }

  /** How far the cake is on its way into the pot, 0 to 1; null while it is on the mat. */
  get flight(): number | null {
    return this.#flown === null ? null : Math.min(this.#flown / CONFIG.toss, 1);
  }

  get made(): number {
    return this.#made;
  }

  /** How far both hands are out over the bowls, 0 to 1. */
  get gesture(): number {
    if (this.#flown !== null) return Math.sin(Math.min(this.#flown / 0.5, 1) * Math.PI);
    return Math.sin(this.progress * Math.PI) ** 2;
  }

  get #next(): CakeStep | null {
    return CAKE_STEPS[this.#laid] ?? null;
  }

  get action(): PastimeAction | null {
    if (!this.active) return 'sitAtMat';
    const busy = this.#flown !== null || this.progress < 1 || !this.#seat.settled;
    return busy || this.#next === null ? null : 'wrapCake';
  }

  get line(): string {
    if (this.#telling > 0) return 'made';
    if (!this.active) return 'leaves';
    return this.#flown === null ? (this.#next ?? 'tie') : 'boil';
  }

  get count(): number | null {
    if (!this.active) return null;
    return this.#telling > 0 ? this.total : this.#laid;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.active || !this.#sources.open()) return Infinity;
    const [, distance] = this.#nearest(player);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (!this.active) {
      const [seat] = this.#nearest(player.position);
      if (!seat) return;
      const { x, z, yaw } = seat;
      const { mat, floorAt } = this.#sources;
      this.#place = { x, z, yaw, floor: floorAt(x, z) + mat, height: 0 };
      [this.#laid, this.#since, this.#flown] = [0, Infinity, null];
      this.#seat.take(player, this.#place);
      return;
    }
    if (this.action === null) return;
    this.#telling = 0;
    this.#laid += 1;
    this.#since = 0;
    this.#sources.emit('fold', this.id);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#telling = Math.max(this.#telling - dt, 0);
    if (!this.active) return;
    if (!this.#seat.hold(dt, player, steering) || !this.#sources.open()) {
      this.leave();
      return;
    }
    const { emit } = this.#sources;
    this.#since += dt;
    if (this.#flown !== null) {
      this.#flown += dt;
      if (this.#flown < CONFIG.toss) return;
      this.#flown = null;
      this.#laid = 0;
      this.#made += 1;
      this.#telling = CONFIG.told;
      emit('boil', this.id);
      emit('done', this.id);
    } else if (this.#laid === CAKE_STEPS.length && this.progress >= 1) {
      this.#flown = 0;
      emit('launch', this.id);
    }
  }

  /** What was begun is finished by those who sit there. */
  leave(): void {
    this.#place = null;
    this.#seat.leave();
    [this.#laid, this.#since, this.#flown] = [0, Infinity, null];
  }

  reset(): void {
    this.leave();
    this.#telling = 0;
  }

  #nearest(player: { readonly x: number; readonly z: number }): [Stand | null, number] {
    let [found, closest]: [Stand | null, number] = [null, Infinity];
    const { seats, taken } = this.#sources;
    for (const seat of seats) {
      const distance = away(player, seat);
      if (distance < closest && !taken(seat)) [found, closest] = [seat, distance];
    }
    return [found, closest];
  }
}
