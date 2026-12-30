import { IcosahedronGeometry, type Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { addClump } from '../foliage/clump';
import { mottle } from '../weathering';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { shaded } from './loft';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';

/** Where the trunk divides, and the limbs that rise from there. */
const FORK: Point = [0.1, 2.7, 0.02];
const LIMBS: readonly Point[] = [
  [1.1, 4.2, 0.5],
  [-0.9, 4.4, 0.7],
  [0.1, 4.3, -1.2],
];
/** Clumps of its crown, narrow and dense: `[light, radius, x, y, z]`. */
const CROWN = [
  [false, 1.4, 0.1, 4.75, 0],
  [true, 1.05, 1.25, 4.4, 0.5],
  [false, 1.05, -1.1, 4.5, 0.65],
  [true, 1.05, 0.1, 4.45, -1.25],
  [true, 1.1, 0, 5.95, 0.1],
] as const;
const CROWN_FLOOR = 3.1;
/** The fruit: how high on the trunk, on which side of it, and how large. */
const FRUIT = [
  [0.72, 0.5, 1],
  [1.18, 2.7, 0.82],
  [1.5, -0.7, 1.1],
  [1.92, 1.5, 0.74],
  [2.2, 3.9, 0.9],
] as const;
const [RIPE, GREEN] = ['#B9A24A', '#8E9C45'] as const;

/**
 * Cây mít: an old jackfruit tree. Its fruit grows straight out of the trunk, as long as an arm, some
 * of it already turning yellow. Nobody bumps their head: its leaves begin over three meters up.
 */
export function addJackfruitTree(world: WorldBuilder, origin: Offset): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, 6));
  world.place(origin, (prop) => {
    prop.solidCylinder(0.3, 3);
    prop.sheet(
      bough([[0, 0, 0], [0.02, 0.4, 0], [0.12, 1.6, 0], FORK], [0.25, 0.23, 0.2, 0.19], {
        roots: [6, 0.4],
        sides: 10,
      }),
      PALETTE.bark,
    );
    for (const [x, y, z] of LIMBS)
      prop.sheet(
        bough(
          [FORK, [x * 0.5, FORK[1] + (y - FORK[1]) * 0.6, z * 0.5], [x, y, z]],
          [0.15, 0.11, 0.06],
          { sides: 6 },
        ),
        PALETTE.bark,
      );
    for (const [light, radius, x, y, z] of CROWN)
      addClump(
        prop,
        light ? PALETTE.leafGreen : PALETTE.crownShade,
        radius,
        { x, y, z },
        { cell: CELLS.broad, floor: CROWN_FLOOR, light: 1.05 },
      );
    for (const [height, angle, size] of FRUIT)
      addFruit(prop, height, angle, size, random() < 0.5 ? RIPE : GREEN);
  });
}

/** One of them, hanging by its stalk against the bark, with the bumps all over its skin. */
function addFruit(
  prop: PropBuilder,
  height: number,
  angle: number,
  size: number,
  color: string,
): void {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const out = 0.2 + 0.16 * size;
  const lean = height * 0.07;
  const at = { x: lean + cos * out, y: height, z: sin * out };
  const body = new IcosahedronGeometry(1, 2).scale(0.16 * size, 0.27 * size, 0.16 * size);
  prop.shape(
    shaded(body, ({ x, y, z }: Vector3) => {
      const bumps = mottle(Math.atan2(z, x) * 5 + 20, y * 34 + 20);
      return 0.74 + bumps * 0.42 + y * 0.5;
    }),
    color,
    at,
  );
  const stalk: Point = [at.x * 0.96, height + 0.24 * size, at.z * 0.96];
  prop.shape(
    tube(stalk, [lean + cos * 0.12, height + 0.42 * size, sin * 0.12], 0.022, 5),
    PALETTE.bark,
  );
}
