import { PALETTE } from '../../../data/palette';
import { CELLS } from '../foliage/atlas';
import { addClump } from '../foliage/clump';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import type { Point } from './shapes';

const BLOSSOM = '#D9422B';
const BLOSSOM_LIGHT = '#EE6A3A';
const FORK: Point = [0, 2.6, 0];
const LIMBS: readonly Point[] = [
  [2.1, 4.2, 0.4],
  [-1.2, 4.3, 1.7],
  [-1.6, 4.1, -1.2],
  [0.8, 4.4, -1.8],
];
/** The crown in flat clouds: `[colour, radius, x, y, z]`. */
const CROWN: readonly (readonly [string, number, number, number, number])[] = [
  [PALETTE.leafGreen, 2.3, 0, 4.7, 0],
  [PALETTE.crownShade, 1.5, 2.2, 4.4, 0.6],
  [PALETTE.leafGreen, 1.5, -1.4, 4.5, 1.9],
  [PALETTE.crownShade, 1.5, -1.9, 4.3, -1.3],
  [PALETTE.leafGreen, 1.4, 0.9, 4.5, -2.1],
  [BLOSSOM, 1.7, 0.2, 5.35, 0.1],
  [BLOSSOM_LIGHT, 1.05, 2.3, 4.95, 0.7],
  [BLOSSOM, 1.1, -1.4, 5.05, 1.9],
  [BLOSSOM_LIGHT, 1, -1.9, 4.85, -1.3],
  [BLOSSOM, 1, 0.9, 5, -2.1],
];

/**
 * Cây phượng: the flame tree of every schoolyard, a wide flat crown that turns red when the
 * summer holidays begin, with fallen blossom round its foot. Only the trunk blocks.
 */
export function addFlameTree(
  world: WorldBuilder,
  { scale = 1, ...origin }: Offset & { readonly scale?: number },
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(0.3 * scale, 3 * scale);
    prop.sheet(
      bough([[0, 0, 0], [0.04, 0.5, 0], [0.08, 1.6, 0.03], FORK], [0.24, 0.22, 0.2, 0.2], {
        sides: 10,
        roots: [5, 0.32],
      }).scale(scale, scale, scale),
      PALETTE.bark,
    );
    for (const limb of LIMBS) {
      const bend: Point = [limb[0] * 0.45, FORK[1] + (limb[1] - FORK[1]) * 0.7, limb[2] * 0.45];
      const [x, y, z] = FORK;
      prop.sheet(
        bough([[x, y - 0.2, z], bend, limb], [0.17, 0.11, 0.04]).scale(scale, scale, scale),
        PALETTE.bark,
      );
    }
    CROWN.forEach(([color, radius, x, y, z], index) => {
      const at = { x: x * scale, y: y * scale, z: z * scale };
      const blossoms = color === BLOSSOM || color === BLOSSOM_LIGHT;
      addClump(prop, color, radius * scale, at, {
        cell: blossoms ? CELLS.blossom : CELLS.feather,
        bunches: blossoms ? 16 : 14,
        flat: 0.42,
        light: blossoms ? 1.25 : 1,
        floor: 2.6 + (index % 3) * 0.05,
      });
    });
    for (let petal = 0; petal < 14; petal += 1) {
      const angle = petal * 2.4;
      const reach = (0.7 + ((petal * 0.37) % 1) * 2.2) * scale;
      const at = { x: Math.cos(angle) * reach, z: Math.sin(angle) * reach, yaw: angle };
      prop.box(petal % 3 === 0 ? BLOSSOM_LIGHT : BLOSSOM, 0.13, 0.012, 0.09, at);
    }
  });
}
