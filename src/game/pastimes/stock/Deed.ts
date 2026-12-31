import type { Spot } from '../../navigation/Spot';
import type { Stand } from '../HomePlaces';
import type { Performer, Steering } from '../Pastime';
import { Seat } from '../Seat';
import type { YardMoment } from './yardDeeds';

/** Something that is seen to happen in the middle of it: at this share of the whole. */
export interface Beat {
  readonly at: number;
  readonly happens: (player: Performer) => void;
}

export interface DeedPlan {
  readonly deed: YardMoment['deed'];
  readonly seconds: number;
  /** Where one stands for it; left out, one stays where one is. */
  readonly stand?: Stand;
  /** What it is done to, or with: whoever does it looks there. */
  readonly at: Spot;
  readonly slot?: number;
  /** In the order in which they come. */
  readonly beats: readonly Beat[];
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/**
 * One thing that is done with both hands and takes its time, like pouring bran: whoever does it steps
 * up to where it is done, and everything comes of it at the instant at which it is seen to. Walking
 * off breaks it off: what has not happened by then does not happen.
 */
export class Deed {
  readonly #seat = new Seat();
  readonly #moment: Mutable<YardMoment> = {
    ...{ deed: 'strew', share: 0, at: { x: 0, z: 0 }, slot: 0 },
  };
  #plan: DeedPlan | null = null;
  #time = 0;
  #next = 0;

  get active(): boolean {
    return this.#plan !== null;
  }

  /** What is seen of it; the same object, written anew. Null while nothing is done. */
  get moment(): YardMoment | null {
    return this.#plan ? this.#moment : null;
  }

  begin(player: Performer, plan: DeedPlan): void {
    const { position } = player;
    const { x, z, yaw } = plan.stand ?? {
      ...{ x: position.x, z: position.z },
      yaw: yawAt(position, plan.at, player.facing),
    };
    this.#plan = plan;
    this.#time = this.#next = 0;
    this.#seat.take(player, { x, z, yaw, floor: position.y, height: 0, standing: true });
    const moment = this.#moment;
    [moment.deed, moment.share, moment.at, moment.slot] = [plan.deed, 0, plan.at, plan.slot ?? 0];
  }

  /** One step. Returns whether it is done, just now. */
  step(dt: number, player: Performer, steering: Steering): boolean {
    const plan = this.#plan;
    if (!plan) return false;
    if (!this.#seat.hold(dt, player, steering)) {
      this.leave();
      return false;
    }
    if (!this.#seat.settled) return false;
    this.#time += dt;
    const share = Math.min(this.#time / plan.seconds, 1);
    this.#moment.share = share;
    for (let beat = plan.beats[this.#next]; beat; beat = plan.beats[this.#next]) {
      if (share < beat.at) break;
      this.#next += 1;
      beat.happens(player);
      // It may have put an end to all of it.
      if (this.#plan !== plan) return false;
    }
    if (share < 1) return false;
    this.leave();
    return true;
  }

  leave(): void {
    this.#plan = null;
    this.#seat.leave();
  }
}

/** Which way somebody looks who looks from one spot at another; as before if that is no way at all. */
export function yawAt(from: Spot, to: Spot, before: number): number {
  const [x, z] = [from.x - to.x, from.z - to.z];
  return Math.hypot(x, z) > 0.05 ? Math.atan2(x, z) : before;
}
