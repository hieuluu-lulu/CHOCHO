import type { BufferGeometry } from 'three';
import { Facets } from './facets';
import { shaded } from './loft';
import type { Point } from './shapes';

/** Half the outline of what hangs on the line, from `[half its width, drop below the line]`. */
const CLOTHES = [
  // A shirt with short sleeves, a towel, a pair of trousers.
  [
    [0.1, 0],
    [0.3, 0.05],
    [0.34, 0.2],
    [0.2, 0.2],
    [0.19, 0.52],
    [0, 0.54],
  ],
  [
    [0.2, 0],
    [0.21, 0.2],
    [0.2, 0.42],
    [0.21, 0.6],
    [0, 0.58],
  ],
  [
    [0.18, 0],
    [0.2, 0.16],
    [0.21, 0.6],
    [0.06, 0.61],
    [0.02, 0.22],
    [0, 0.2],
  ],
] as const;

/** One piece of washing, hung from the origin, with a fold down its middle and the wind in it. */
export function createWashing(kind: number, seed: number): BufferGeometry {
  const half = CLOTHES[kind] ?? CLOTHES[0];
  const cloth = new Facets();
  const blow = (x: number, down: number): Point => [
    x,
    -down,
    Math.sin(x * 9 + seed * 1.7) * 0.05 * (down + 0.1) + down * 0.12 * Math.sin(seed * 2.3),
  ];
  for (const side of [-1, 1]) {
    half.slice(1).forEach(([x, down], index) => {
      const [beforeX, before] = half[index] ?? [x, down];
      const [inner, outer] = [Math.min(before, 0.5), Math.min(down, 0.5)];
      for (const inside of [-9, 9]) {
        // Trousers stay open between the legs; everything else is filled to its middle.
        const seam = kind === 2 ? 0.1 : 0;
        cloth.quad(
          blow(side * beforeX, before),
          blow(side * x, down),
          blow(side * Math.min(seam, x), outer),
          blow(side * Math.min(seam, beforeX), inner),
          [0, -0.3, inside],
        );
      }
    });
  }
  return shaded(
    cloth.build(),
    ({ x, y }) => 1.02 - Math.abs(Math.sin(x * 9 + seed)) * 0.16 + y * 0.1,
  );
}
