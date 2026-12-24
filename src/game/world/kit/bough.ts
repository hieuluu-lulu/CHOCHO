import { CELLS, type Cell } from '../foliage/atlas';
import type { BufferGeometry } from 'three';
import { loft, wrap } from './loft';
import type { Point } from './shapes';

export interface BoughOptions {
  readonly sides?: number;
  readonly cell?: Cell;
  /** How often the picture of the bark runs along it. */
  readonly times?: number;
  /** Ridges that spread into roots at its foot: how many, and how far they stand out. */
  readonly roots?: readonly [count: number, reach: number];
}

/**
 * A trunk or a limb in its bark: a round skin along a line of points, as thick at each of them as
 * `girths` says. Its ends stay open; they lie in the ground, in another limb or among leaves.
 */
export function bough(
  points: readonly Point[],
  girths: readonly number[],
  { sides = 8, cell = CELLS.bark, times = 1, roots = [0, 0] }: BoughOptions = {},
): BufferGeometry {
  const [first, last] = [points[0] ?? [0, 0, 0], points.at(-1) ?? [0, 1, 0]];
  // Any direction does to count the sides from, as long as the limb does not run along it.
  const steep = Math.abs(last[1] - first[1]) > Math.hypot(last[0] - first[0], last[2] - first[2]);
  const [count, reach] = roots;
  const skin = loft(
    points.map((at, index) => {
      const girth = girths[index] ?? girths.at(-1) ?? 0.1;
      return { at, wide: girth, up: girth };
    }),
    {
      sides,
      up: steep ? [0.08, 0, -1] : [0, 1, 0],
      swell: (angle, along) => {
        const foot = Math.max(1 - along / 0.3, 0) ** 2;
        return 1 + foot * reach * (0.5 + 0.5 * Math.cos(angle * count));
      },
    },
  );
  return wrap(skin, cell, times);
}
