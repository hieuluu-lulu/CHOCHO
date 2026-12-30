import { MathUtils } from 'three';
import type { RaceSide } from '../../../../shared/boatRace';
import { RACE_BOAT } from '../../../data/race';
import type { RacePlace } from './RacePlace';

/** Where a boat is on the water: its middle, and which way its bow points; 0 is towards -Z. */
export interface BoatSpot {
  x: number;
  z: number;
  yaw: number;
}

/** The way is worked out at places this far apart. */
const PIECE = 0.25;
/**
 * Something so long does not swing round at full speed: for every meter that is rowed round the
 * post it goes on only so far, and it takes the crew so long to slow down and to pick up again.
 */
const SWING = { slowest: 0.42, ease: 5 } as const;
/** The bow turns a little before the middle of the boat does, and keeps on a little after it. */
const DRIFT = 1.5;

/**
 * The way of the boats: a pure function of how far one has been rowed. From 0 at the start, round
 * the post, over the line at `finish`, and round at home to where it began at `loop`; before 0 it
 * lies back at the pier. Everybody who knows how far a boat is sees it in the same place.
 */
export class RaceCourse {
  /** How far a boat has been rowed when its bow is over the line again. */
  readonly finish: number;
  /** And when it is where it started. */
  readonly loop: number;
  /** While it goes round its post it is between these two. */
  readonly turn: readonly [from: number, to: number];
  /** At the pier: so far behind the start. */
  readonly berth: number;
  readonly #place: RacePlace;
  /** How far along the way one is after so many pieces that have been rowed. */
  readonly #along: Float64Array;
  /** Out to the post, half round it, and back to where it turns at home. */
  readonly #out: number;
  readonly #bend: number;
  readonly #back: number;

  constructor(place: RacePlace) {
    this.#place = place;
    const { start, berth, home, line, round, lanes } = place;
    // Both posts are as far out as each other.
    this.#out = start - lanes[0].post.z;
    this.#bend = Math.PI * round;
    this.#back = home - lanes[0].post.z;
    this.berth = berth - start;
    const length = this.#out + this.#back + this.#bend * 2 + home - start;
    const [first, last] = [this.#out, this.#out + this.#bend];
    const along: number[] = [0];
    let at = 0;
    while (at < length) {
      const { smoothstep, lerp } = MathUtils;
      const { slowest, ease } = SWING;
      const near =
        smoothstep(at, first - ease, first + ease * 0.2) *
        (1 - smoothstep(at, last - ease * 0.2, last + ease));
      at = Math.min(at + PIECE * lerp(1, slowest, near), length);
      along.push(at);
    }
    this.#along = Float64Array.from(along);
    this.loop = (along.length - 1) * PIECE;
    // Homeward bound the bow is ahead of the middle, to the south.
    const over = last + (line - RACE_BOAT.bow - lanes[0].post.z);
    this.finish = this.#rowed(over);
    this.turn = [this.#rowed(first), this.#rowed(last)];
  }

  /** Where a boat is that has been rowed so far. */
  at(side: RaceSide, rowed: number, out: BoatSpot): BoatSpot {
    const { round, start, lanes } = this.#place;
    const { x } = lanes[side].post;
    if (rowed <= 0) {
      [out.x, out.z, out.yaw] = [x + round, start - rowed, 0];
      return out;
    }
    const along = this.#alongAt(rowed);
    this.#spotAt(x, along, out);
    out.yaw = (this.#yawAt(along - DRIFT) + this.#yawAt(along) + this.#yawAt(along + DRIFT)) / 3;
    return out;
  }

  #alongAt(rowed: number): number {
    const last = this.#along.length - 1;
    const at = Math.min(rowed / PIECE, last);
    const piece = Math.min(Math.floor(at), last - 1);
    return MathUtils.lerp(this.#along[piece] ?? 0, this.#along[piece + 1] ?? 0, at - piece);
  }

  #rowed(along: number): number {
    const piece = this.#along.findIndex((at) => at >= along);
    const [before, after] = [this.#along[piece - 1] ?? 0, this.#along[piece] ?? 0];
    return (piece - 1 + (along - before) / Math.max(after - before, 1e-9)) * PIECE;
  }

  #spotAt(x: number, along: number, out: BoatSpot): void {
    const { round, start, home, lanes } = this.#place;
    const post = lanes[0].post.z;
    let left = along;
    if (left <= this.#out) {
      [out.x, out.z] = [x + round, start - left];
      return;
    }
    left -= this.#out;
    if (left <= this.#bend) {
      const angle = left / round;
      [out.x, out.z] = [x + Math.cos(angle) * round, post - Math.sin(angle) * round];
      return;
    }
    left -= this.#bend;
    if (left <= this.#back) {
      [out.x, out.z] = [x - round, post + left];
      return;
    }
    left -= this.#back;
    if (left <= this.#bend) {
      const angle = left / round;
      [out.x, out.z] = [x - Math.cos(angle) * round, home + Math.sin(angle) * round];
      return;
    }
    [out.x, out.z] = [x + round, home - (left - this.#bend)];
  }

  /** The way along which it goes there; it grows with every turn. */
  #yawAt(along: number): number {
    const { round } = this.#place;
    const first = MathUtils.clamp((along - this.#out) / round, 0, Math.PI);
    const home = this.#out + this.#bend + this.#back;
    return first + MathUtils.clamp((along - home) / round, 0, Math.PI);
  }
}

/** Where something in a boat is on the water: `x` to its right, and `z` behind its middle. */
export function onBoard(
  { x, z, yaw }: Readonly<BoatSpot>,
  inside: { readonly x: number; readonly z: number },
  out: { x: number; z: number },
): void {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  out.x = x + inside.x * cos + inside.z * sin;
  out.z = z - inside.x * sin + inside.z * cos;
}
