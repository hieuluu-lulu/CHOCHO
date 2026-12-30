import type { Spot } from '../navigation/Spot';
import type { RiverRoute, RiverWay } from './RiverRoute';

/** Which way a bow swings: to the left, or to the right. */
export type Turn = 1 | -1;

/** Somewhere on the river, and the way a bow points there: 0 is towards -Z. */
export interface Pose extends Readonly<Spot> {
  readonly yaw: number;
}

/** A piece of the way: an arc to one side, or straight ahead. */
interface Piece extends Pose {
  readonly turn: Turn | 0;
  readonly length: number;
}

export interface PassageOptions {
  /** How tight the boat turns, in meters. */
  readonly radius: number;
  /** To which side it has to turn first, and last; either, where nothing is said. */
  readonly first?: Turn | undefined;
  readonly last?: Turn | undefined;
}

const FULL = Math.PI * 2;
/** An arc this close to a whole turn is none at all, but for the rounding. */
const ROUNDING = 1e-6;

function turnBy(angle: number): number {
  const turned = ((angle % FULL) + FULL) % FULL;
  return FULL - turned < ROUNDING ? 0 : turned;
}

/** So many meters on from the start of a piece, on an arc of that radius. */
function along({ x, z, yaw, turn }: Omit<Piece, 'length'>, meters: number, radius: number): Pose {
  if (turn === 0) return { x: x - Math.sin(yaw) * meters, z: z - Math.cos(yaw) * meters, yaw };
  const now = yaw + (turn * meters) / radius;
  const reach = turn * radius;
  return {
    x: x + (Math.cos(now) - Math.cos(yaw)) * reach,
    z: z - (Math.sin(now) - Math.sin(yaw)) * reach,
    yaw: now,
  };
}

/**
 * The ways from one pose to another for whoever cannot turn on the spot: an arc, a straight, and
 * an arc again, the shortest first. There are four of them at most.
 */
export function passagesBetween(
  from: Pose,
  to: Pose,
  { radius, first, last }: PassageOptions,
): Passage[] {
  const found: Passage[] = [];
  const middle = ({ x, z, yaw }: Pose, turn: Turn): Spot => ({
    x: x - Math.cos(yaw) * radius * turn,
    z: z + Math.sin(yaw) * radius * turn,
  });
  for (const start of first ? [first] : ([1, -1] as const))
    for (const end of last ? [last] : ([1, -1] as const)) {
      const [a, b] = [middle(from, start), middle(to, end)];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const apart = Math.hypot(dx, dz);
      // Where the second arc goes the other way round, the straight runs across in between.
      const across = radius * (end - start);
      if (Math.abs(across) > apart) continue;
      const heading = Math.atan2(-dx, -dz) - (across === 0 ? 0 : Math.asin(across / apart));
      const straight = Math.sqrt(apart ** 2 - across ** 2);
      const pieces: Piece[] = [];
      let at: Pose = { x: from.x, z: from.z, yaw: from.yaw };
      const lengths = [
        [start, turnBy(start * (heading - from.yaw)) * radius],
        [0, straight],
        [end, turnBy(end * (to.yaw - heading)) * radius],
      ] as const;
      for (const [turn, length] of lengths) {
        const piece = { ...at, turn, length };
        pieces.push(piece);
        at = along(piece, length, radius);
      }
      found.push(new Passage(pieces, radius));
    }
  return found.sort((one, other) => one.length - other.length);
}

/**
 * A way over the river that is gone only once: off the round that a boat goes, over to wherever
 * somebody calls for it, and back again. Those who look ahead see it go on along the round.
 */
export class Passage implements RiverWay {
  readonly length: number;
  /**
   * How far it comes round at most in one direction, in radians, whatever it does before and after:
   * with much more than half a turn it is a loop, and not a way.
   */
  readonly winds: number;
  readonly #pieces: readonly Piece[];
  readonly #radius: number;
  /** Whether a boat puts in at its end. */
  #lands = true;
  #onto: { readonly round: RiverRoute; readonly along: number } | null = null;
  #runUp = 0;

  constructor(pieces: readonly Piece[], radius: number) {
    this.#pieces = pieces;
    this.#radius = radius;
    this.length = pieces.reduce((sum, { length }) => sum + length, 0);
    let [most, left, right] = [0, 0, 0];
    for (const { turn, length } of pieces) {
      const angle = (turn * length) / radius;
      left = Math.max(left + angle, 0);
      right = Math.max(right - angle, 0);
      most = Math.max(most, left, right);
    }
    this.winds = most;
  }

  /** Lying where one is. */
  static at({ x, z, yaw }: Pose): Passage {
    return new Passage([{ x, z, yaw, turn: 0, length: 0 }], 1);
  }

  /** One way after the other: the second begins where the first one ends. */
  then(next: Passage): Passage {
    return new Passage([...this.#pieces, ...next.#pieces], this.#radius);
  }

  /** The same way, but at its end it goes on along a round, from there on. */
  onto(round: RiverRoute, from: number): this {
    this.#onto = { round, along: from };
    this.#lands = false;
    return this;
  }

  /** The same way, for whoever may have to go back a little: so much room is behind its start. */
  after(runUp: number): this {
    this.#runUp = runUp;
    return this;
  }

  /** How far along it one is after going back as far as there is room. */
  get start(): number {
    return -this.#runUp;
  }

  /** The round that it leads onto, and where; null for one that ends at a landing. */
  get leadsTo(): { readonly round: RiverRoute; readonly along: number } | null {
    return this.#onto;
  }

  get berths(): readonly number[] {
    return this.#lands ? [this.length] : [];
  }

  at(meters: number, out: Spot): void {
    const onto = this.#onto;
    if (onto && meters > this.length) {
      onto.round.at(onto.along + meters - this.length, out);
      return;
    }
    const { x, z } = this.#poseAt(meters);
    out.x = x;
    out.z = z;
  }

  headingAt(meters: number): number {
    const onto = this.#onto;
    if (onto && meters > this.length)
      return onto.round.headingAt(onto.along + meters - this.length);
    return this.#poseAt(meters).yaw;
  }

  /** Nobody comes past the same place twice. */
  ahead(from: number, to: number): number {
    return to >= from ? to - from : Infinity;
  }

  #poseAt(meters: number): Pose {
    const [first] = this.#pieces;
    if (first && meters < 0)
      return along({ ...first, turn: 0 }, Math.max(meters, this.start), this.#radius);
    let left = Math.min(Math.max(meters, 0), this.length);
    for (const piece of this.#pieces) {
      if (left <= piece.length) return along(piece, left, this.#radius);
      left -= piece.length;
    }
    const last = this.#pieces.at(-1);
    if (!last) throw new Error('A way over the river that leads nowhere');
    return along(last, last.length, this.#radius);
  }
}
