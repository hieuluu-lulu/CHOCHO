import { PALETTE } from '../../../data/palette';
import { CELLS } from '../foliage/atlas';
import type { PropBuilder } from '../WorldBuilder';
import type { RoofPlan } from './countryParts';
import { loft, shaded, wrap } from './loft';
import type { Point } from './shapes';

/**
 * Rolls of straw down the hips of a thatched roof, where the rows of two slopes meet; without them
 * one looks in between the two. `eave` is how high the roof begins, `thick` how thick they are.
 */
export function addHips(
  prop: PropBuilder,
  { minX, maxX, halfZ, rise, ridge }: RoofPlan,
  eave: number,
  thick = 1,
): void {
  for (const [top, corner] of [
    [ridge[0], minX],
    [ridge[1], maxX],
  ] as const) {
    const foot = corner + Math.sign(corner - top) * 0.04;
    for (const end of [-1, 1]) {
      const roll = [0, 0.33, 0.66, 1].map((share) => ({
        at: [
          top + (foot - top) * share,
          eave + rise * (1 - share) + 0.09 + Math.sin(share * Math.PI) * 0.06,
          end * (halfZ + 0.04) * share,
        ] as Point,
        wide: (0.19 - share * 0.04) * thick,
        up: (0.12 - share * 0.03) * thick,
      }));
      const straw = wrap(loft(roll, { sides: 6 }), CELLS.straw, 3);
      prop.sheet(
        shaded(straw, ({ y }) => 0.84 + ((y - eave) / rise) * 0.3),
        PALETTE.thatch,
      );
    }
  }
}
