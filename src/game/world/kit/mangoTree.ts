import { IcosahedronGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { addClump } from '../foliage/clump';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { tube } from './shapes';
import { seedAt } from './variation';

/** Clumps of the crown at scale 1: `[light, radius, x, y, z]`, dense and dome-shaped. */
const CROWN = [
  [false, 1.35, 0, 2.95, 0],
  [true, 0.9, 0.95, 2.85, 0.35],
  [false, 0.9, -0.9, 2.8, -0.3],
  [true, 0.8, -0.2, 3.65, 0.1],
  [false, 0.8, 0.25, 2.75, -1],
] as const;
const FRUITS = 7;

/**
 * Cây xoài: a short trunk that forks low, a dense dark dome of leaves, and mangoes hanging out of
 * it on their stalks. About 4 m tall at scale 1; from scale 1.5 on nobody bumps their head.
 */
export function addMangoTree(
  world: WorldBuilder,
  { scale, ...origin }: Offset & { readonly scale: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, FRUITS));
  world.place(origin, (prop) => {
    prop.solidCylinder(0.2 * scale, 2.6);
    prop.sheet(
      bough(
        [
          [0, 0, 0],
          [0, 0.3 * scale, 0],
          [0.02, 1.4 * scale, 0],
        ],
        [0.15 * scale, 0.14 * scale, 0.13 * scale],
        { roots: [5, 0.33], sides: 10 },
      ),
      PALETTE.bark,
    );
    for (const [x, z] of [
      [0.7, 0.2],
      [-0.6, -0.3],
      [0.1, -0.7],
    ] as const) {
      prop.sheet(
        bough(
          [
            [0, 1.25 * scale, 0],
            [x * 0.55 * scale, 1.9 * scale, z * 0.55 * scale],
            [x * scale, 2.6 * scale, z * scale],
          ],
          [0.1 * scale, 0.08 * scale, 0.05 * scale],
          { sides: 6 },
        ),
        PALETTE.bark,
      );
    }
    for (const [light, radius, x, y, z] of CROWN) {
      const color = light ? PALETTE.mangoLeaf : PALETTE.crownShade;
      const at = { x: x * scale, y: y * scale, z: z * scale };
      addClump(prop, color, radius * scale, at, { floor: 1.5 * scale, light: 1.12 });
    }
    for (let fruit = 0; fruit < FRUITS; fruit += 1) {
      const angle = (fruit / FRUITS) * Math.PI * 2 + random() * 0.6;
      const reach = (0.95 + random() * 0.45) * scale;
      const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const y = (1.78 + random() * 0.2) * scale;
      prop.shape(tube([x, y, z], [x, y + 0.42 * scale, z], 0.012, 3), PALETTE.mangoLeaf);
      const mango = new IcosahedronGeometry(0.1, 1).scale(0.9, 1.35, 0.9);
      prop.shape(mango, random() < 0.6 ? PALETTE.mango : PALETTE.bambooLeaf, { x, y, z });
    }
  });
}
