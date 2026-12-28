import { SLEEP_CONFIG as CONFIG } from '../../data/pastimes';
import type { DayClock } from '../systems/DayClock';
import type { Point3 } from '../physics/CollisionWorld';
import { isInside, shareRoom, type HomePlaces, type LyingPlace } from './HomePlaces';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from './Pastime';
import { Seat } from './Seat';

/** Who else lives through the same day, as far as whoever goes to bed has to know. */
export interface Household {
  /** The player's place in the room; null for whoever plays alone. */
  readonly seat: number | null;
  /** An evening of the story goes on: nobody gets any sleep before its ending. */
  readonly restless: boolean;
  /** Whether it is this window that keeps the time for all. */
  readonly keeps: boolean;
  /** Among strangers, who have one day for all, one only lies down for a while. */
  readonly rests: boolean;
  /** Everybody else who is there. */
  readonly others: readonly { readonly seat: number; readonly asleep: boolean }[];
}

/** So many find room side by side on the bed; whoever comes after them has the mat. */
const ABREAST = 2;
const STILL: Steering = { moveX: 0, moveY: 0, cameraYaw: 0 };

/** Whether somebody with this place in the room sleeps on the bed, and not on the mat. */
export function hasBed(seat: number | null): boolean {
  return (seat ?? 0) < ABREAST;
}

/**
 * Going to bed: one lies down at home, and the hours fly by until morning, or by day until the
 * evening. Friends share one day, so for them it does once everybody lies in bed; until then
 * whoever waits can get up again.
 */
export class Sleep implements Pastime {
  readonly id = 'sleep';
  readonly target = 'bed';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #home: HomePlaces;
  readonly #clock: DayClock;
  readonly #household: Household;
  readonly #emit: OnPastime;
  readonly #seat = new Seat();
  /** Whether they lay down by day. */
  #nap = false;
  /** How long they have been lying. */
  #lain = 0;

  constructor(home: HomePlaces, clock: DayClock, household: Household, emit: OnPastime) {
    this.#home = home;
    this.#clock = clock;
    this.#household = household;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#seat.taken;
  }

  get carries(): 'lying' | null {
    return this.active ? 'lying' : null;
  }

  /** Whether they lie in bed and mean to sleep. */
  get asleep(): boolean {
    return this.#seat.settled;
  }

  /** The way the house looks that they sleep at, for the camera; null while they are up. */
  get facing(): number | null {
    return this.active ? this.#place.out.yaw : null;
  }

  get action(): 'sleep' | 'nap' | 'getUp' | null {
    if (!this.active) return this.#clock.isDay ? 'nap' : 'sleep';
    return this.asleep && !this.#isDeep ? 'getUp' : null;
  }

  get line(): string {
    if (!this.asleep) return 'down';
    if (this.#isDeep) return this.#nap ? 'nap' : 'sleep';
    return this.#household.rests ? 'rest' : 'wait';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#household.restless || !isInside(this.#home, player)) return Infinity;
    const place = this.#place;
    if (!shareRoom(this.#home, player, place)) return Infinity;
    const distance = Math.min(away(player, place), away(player, place.out));
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (this.active) {
      if (this.action === 'getUp') this.#getUp(player);
      return;
    }
    const place = this.#place;
    this.#nap = this.#clock.isDay;
    this.#lain = 0;
    this.#seat.take(player, { ...place, ...this.#spot(place), settle: CONFIG.lieDown });
    this.#emit('lie', this.id);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    if (!this.active) return;
    // Nobody gets up while the hours fly.
    if (!this.#seat.hold(dt, player, this.#isDeep ? STILL : steering)) return;
    if (!this.asleep) return;
    this.#lain += dt;
    const clock = this.#clock;
    if (clock.isDay !== this.#nap) {
      this.#getUp(player);
      this.#emit('wake', this.id);
    } else if (this.#isDeep && this.#household.keeps && !clock.rushing)
      clock.rushTo(
        this.#nap ? 'evening' : 'morning',
        this.#nap ? CONFIG.napFlies : CONFIG.nightFlies,
      );
  }

  leave(): void {
    if (!this.active) return;
    this.#seat.leave();
    this.#clock.halt();
  }

  reset(): void {
    this.leave();
  }

  /** Everybody lies in bed, and has for a moment: nothing keeps them from sleeping. */
  get #isDeep(): boolean {
    if (this.#household.rests) return false;
    return this.#lain >= CONFIG.doze && this.#household.others.every(({ asleep }) => asleep);
  }

  get #place(): LyingPlace {
    const { bed, mat } = this.#home;
    return hasBed(this.#household.seat) ? bed : mat;
  }

  /** In the middle of the bed; among friends on their own side of it, by their place in the room. */
  #spot({ x, z, yaw }: LyingPlace): { x: number; z: number } {
    const { seat } = this.#household;
    if (seat === null) return { x, z };
    const aside = (seat % ABREAST === 0 ? -1 : 1) * CONFIG.abreast;
    return { x: x + Math.cos(yaw) * aside, z: z - Math.sin(yaw) * aside };
  }

  #getUp(player: Performer): void {
    this.#seat.getUp(player);
  }
}
