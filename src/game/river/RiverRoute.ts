import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { Spot } from '../navigation/Spot';

export interface RiverNode extends Readonly<Spot> {
  /** Whether a boat puts in here. The way runs along the landing. */
  readonly berth?: boolean;
}

/** A way round the river: corners that a boat goes past, and landings where it puts in. */
export interface RiverRoutePlan {
  readonly id: string;
  readonly nodes: readonly RiverNode[];
  /**
   * A shorter round from the same landing, for a boat with only one: it takes this one when it
   * has somebody aboard who wants to see the river, and be back before long.
   */
  readonly tour?: readonly RiverNode[];
}

/** A way over the water as whoever goes along it knows it, measured in meters. */
export interface RiverWay {
  readonly length: number;
  /** How far along it its landings are. */
  readonly berths: readonly number[];
  /** Where one is after so many meters, and which way one faces there: 0 is towards -Z. */
  at(meters: number, out: Spot): void;
  headingAt(meters: number): number;
  /** How far it is from one place on it to another, always going on; Infinity if it never gets there. */
  ahead(from: number, to: number): number;
}

/** The way is measured in pieces about this long. */
const PIECE = 0.5;

/**
 * A closed way over the water, smooth, and measured by its length: where one is after so many
 * meters, and which way one faces there.
 */
export class RiverRoute implements RiverWay {
  readonly length: number;
  /** How far along the way its landings are. */
  readonly berths: readonly number[];
  readonly #spots: readonly Vector3[];
  readonly #piece: number;
  readonly #behind: Spot = { x: 0, z: 0 };
  readonly #before: Spot = { x: 0, z: 0 };

  constructor(nodes: readonly RiverNode[]) {
    const corners = nodes.map(({ x, z }) => new Vector3(x, 0, z));
    const curve = new CatmullRomCurve3(corners, true, 'centripetal');
    // Fine enough that a meter of the curve is a meter on the water.
    curve.arcLengthDivisions = nodes.length * 60;
    const length = curve.getLength();
    const pieces = Math.max(Math.round(length / PIECE), 8);
    this.length = length;
    this.#piece = length / pieces;
    this.#spots = curve.getSpacedPoints(pieces);
    this.berths = nodes.flatMap(({ x, z, berth }) => (berth ? [this.#nearest(x, z)] : []));
  }

  /** Where one is after so many meters. */
  at(meters: number, out: Spot): void {
    const [from, to, share] = this.#between(meters);
    out.x = MathUtils.lerp(from.x, to.x, share);
    out.z = MathUtils.lerp(from.z, to.z, share);
  }

  /** The way one faces there: 0 is towards -Z. */
  headingAt(meters: number): number {
    this.at(meters - this.#piece, this.#behind);
    this.at(meters + this.#piece, this.#before);
    return Math.atan2(this.#behind.x - this.#before.x, this.#behind.z - this.#before.z);
  }

  /** How far it is from one place on the way to another, always going on. */
  ahead(from: number, to: number): number {
    return MathUtils.euclideanModulo(to - from, this.length);
  }

  #between(meters: number): readonly [from: Vector3, to: Vector3, share: number] {
    const along = MathUtils.euclideanModulo(meters, this.length) / this.#piece;
    const index = Math.min(Math.floor(along), this.#spots.length - 2);
    const [from, to] = [this.#spots[index], this.#spots[index + 1]];
    if (!from || !to) throw new Error('A way over the river without water.');
    return [from, to, along - index];
  }

  #nearest(x: number, z: number): number {
    let [nearest, closest] = [0, Infinity];
    this.#spots.forEach((spot, index) => {
      const away = Math.hypot(spot.x - x, spot.z - z);
      if (away < closest) [nearest, closest] = [index, away];
    });
    // Between two of the pieces, to the centimeter.
    const spot: Spot = { x: 0, z: 0 };
    let [best, least] = [nearest * this.#piece, closest];
    for (let step = -50; step <= 50; step += 1) {
      const along = (nearest + step / 50) * this.#piece;
      this.at(along, spot);
      const away = Math.hypot(spot.x - x, spot.z - z);
      if (away < least) [best, least] = [along, away];
    }
    return MathUtils.euclideanModulo(best, this.length);
  }
}
