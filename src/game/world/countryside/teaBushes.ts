import { createRandom } from '../../../utils/createRandom';

/** A bush of tea: where it grows, and how large it has got. */
export interface TeaBush {
  readonly x: number;
  /** The ground that it grows on. */
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
  /** By how much it leans with the slope: meters up for each meter to the east, and to the south. */
  readonly riseX: number;
  readonly riseZ: number;
  /** Which way round it has grown, in radians. */
  readonly turn: number;
  /** How much of it are young leaves, 0 for one that has just been picked to 1. */
  readonly fresh: number;
}

/** The top of a bush at a spot: its height, and which way it slopes off. */
export interface Hedge {
  readonly y: number;
  readonly leanX: number;
  readonly leanZ: number;
}

/**
 * Half of a bush in cross-section, from its top down to the ground, for a radius and a height of
 * 1: `[out, up]`. Pickers keep it low and broad, flat enough on top to pluck from; below its
 * skirt one sees the wood that it stands on.
 */
export const BUSH_OUTLINE = [
  [0, 1],
  [0.46, 0.95],
  [0.85, 0.7],
  [1, 0.36],
  [0.34, -0.12],
] as const;

/** Fixes how each bush has grown. */
const SEED = 411;
const SIZE = { radius: 0.61, wide: 0.05, height: 0.6, high: 0.14 } as const;
/** By which share of the slope a bush leans with it: the rest it makes up for by growing upright. */
const LEANS = 0.7;
/** Every so many of them is a young one that was planted where an old one had died. */
const YOUNG = { share: 0.05, size: 0.62 } as const;
/** No bush stands farther than this out of its row, or from its place in it. */
const ASIDE = 0.04;
const ALONG = 0.07;
/** The bushes are looked up by squares of this size, larger than any of them. */
const CELL = 1.4;

export type HeightAt = (x: number, z: number) => number;

/** Lets one bush after another grow, each a little different from the one before. */
export class Nursery {
  readonly #random = createRandom(SEED);

  /** How far out of its place the next bush stands: along its row, and across it. */
  scatter(): readonly [along: number, across: number] {
    return [(this.#random() - 0.5) * 2 * ALONG, (this.#random() - 0.5) * 2 * ASIDE];
  }

  /** `fresh` is how far its whole row has come since it was picked. */
  grow(x: number, z: number, heightAt: HeightAt, fresh: number): TeaBush {
    const random = this.#random;
    const slope = (alongX: number, alongZ: number): number =>
      (heightAt(x + alongX, z + alongZ) - heightAt(x - alongX, z - alongZ)) * LEANS;
    const size = random() < YOUNG.share ? YOUNG.size : 1;
    return {
      x,
      y: heightAt(x, z),
      z,
      riseX: slope(0.5, 0),
      riseZ: slope(0, 0.5),
      radius: (SIZE.radius + (random() - 0.5) * 2 * SIZE.wide) * size,
      height: (SIZE.height + (random() - 0.5) * SIZE.high) * size,
      turn: random() * Math.PI * 2,
      fresh: Math.min(Math.max(fresh + (random() - 0.5) * 0.35, 0), 1),
    };
  }
}

/** Finds the bush at a spot. */
export class BushIndex {
  readonly #cells = new Map<string, TeaBush[]>();

  constructor(bushes: Iterable<TeaBush>) {
    for (const bush of bushes) {
      const key = keyOf(Math.floor(bush.x / CELL), Math.floor(bush.z / CELL));
      const cell = this.#cells.get(key);
      if (cell) cell.push(bush);
      else this.#cells.set(key, [bush]);
    }
  }

  /** The bushes whose middle lies within a stretch of land. */
  *within(minX: number, maxX: number, minZ: number, maxZ: number): Generator<TeaBush> {
    for (let i = Math.floor(minX / CELL); i * CELL < maxX; i += 1)
      for (let j = Math.floor(minZ / CELL); j * CELL < maxZ; j += 1)
        for (const bush of this.#cells.get(keyOf(i, j)) ?? [])
          if (bush.x >= minX && bush.x < maxX && bush.z >= minZ && bush.z < maxZ) yield bush;
  }

  /** The top of whichever bush is the highest at a spot; null where none grows. */
  topAt(x: number, z: number): Hedge | null {
    let best: Hedge | null = null;
    for (const bush of this.within(x - CELL / 2, x + CELL / 2, z - CELL / 2, z + CELL / 2)) {
      const { radius, height } = bush;
      const [outX, outZ] = [(x - bush.x) / radius, (z - bush.z) / radius];
      const up = riseOf(Math.hypot(outX, outZ));
      const y = bush.y + up * height + (x - bush.x) * bush.riseX + (z - bush.z) * bush.riseZ;
      if (up > 0 && y > (best?.y ?? -Infinity)) best = { y, leanX: outX, leanZ: outZ };
    }
    return best;
  }
}

const keyOf = (column: number, row: number): string => `${String(column)}|${String(row)}`;

/** How high a bush is so far from its middle, for a radius and a height of 1; 0 beside it. */
function riseOf(out: number): number {
  for (let index = 1; index < BUSH_OUTLINE.length; index += 1) {
    const [from, to] = [BUSH_OUTLINE[index - 1], BUSH_OUTLINE[index]];
    if (!from || !to || to[0] < from[0]) break;
    if (out <= to[0]) return from[1] + ((to[1] - from[1]) * (out - from[0])) / (to[0] - from[0]);
  }
  return 0;
}
