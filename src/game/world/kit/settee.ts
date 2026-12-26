import { SphereGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { blockUp } from './homeFurniture';
import { tube, turned } from './shapes';

const LACQUER = '#6E2A1C';
/** Trường kỷ: how long and deep the bench of the living room is, and how high one sits on it. */
export const SETTEE = { width: 1.66, depth: 0.56, seat: 0.4, back: 0.92 } as const;
/** The low table in front of it: so far from its middle, and so big. */
export const SETTEE_TABLE = { width: 0.84, depth: 0.46, top: 0.4, out: 0.84 } as const;

/**
 * Trường kỷ: the long carved bench on which guests are asked to sit down, with a low table in front
 * of it, unless there is no room for one. On that stand a teapot in its basket, cups and a vase. Its
 * front is towards -Z.
 */
export function addSettee(
  world: WorldBuilder,
  { table = true, ...origin }: Offset & { readonly table?: boolean },
): void {
  const { width, depth, seat, back } = SETTEE;
  world.place(origin, (prop) => {
    blockUp(prop, width, back, 0.12, { z: depth / 2 - 0.06 });
    prop.solidBox(width, seat, depth);
    prop.box(PALETTE.bark, width, 0.05, depth, { y: seat - 0.05 }, 'wood');
    prop.box(LACQUER, width - 0.1, 0.07, 0.04, { y: seat - 0.12, z: -depth / 2 + 0.06 }, 'wood');
    const wall = depth / 2 - 0.05;
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.05);
      for (const z of [-depth / 2 + 0.06, wall])
        prop.box(LACQUER, 0.07, z > 0 ? back : seat + 0.22, 0.07, { x, z }, 'wood');
      prop.box(LACQUER, 0.08, 0.045, depth, { x, y: seat + 0.2 }, 'wood');
    }
    prop.box(LACQUER, width + 0.06, 0.07, 0.08, { y: back - 0.03, z: wall }, 'wood');
    // Three carved panels between the posts of the back, each with a disc of mother-of-pearl.
    for (const panel of [-1, 0, 1]) {
      const at = { x: panel * 0.5, y: seat + 0.06, z: wall };
      prop.box(PALETTE.woodDark, 0.42, back - seat - 0.14, 0.03, at, 'wood');
      const disc = new SphereGeometry(0.09, 14, 8).scale(1, 1, 0.12);
      prop.shape(disc, '#E9DFC8', { x: at.x, y: seat + 0.27, z: wall - 0.018 });
    }
    // Cushions of flowered cloth.
    for (const side of [-1, 1])
      prop.box(side < 0 ? '#C9563C' : '#4E8F86', 0.62, 0.05, depth - 0.16, {
        x: side * 0.37,
        y: seat,
        z: -0.03,
      });
    if (table) addLowTable(prop, -SETTEE_TABLE.out);
  });
}

function addLowTable(prop: PropBuilder, z: number): void {
  const { width, depth, top } = SETTEE_TABLE;
  prop.solidBox(width, top + 0.1, depth, { z });
  prop.box(PALETTE.bark, width, 0.045, depth, { y: top - 0.045, z }, 'wood');
  prop.box(LACQUER, width - 0.12, 0.08, depth - 0.1, { y: top - 0.125, z }, 'wood');
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      prop.box(LACQUER, 0.055, top - 0.045, 0.055, {
        x: side * (width / 2 - 0.05),
        z: z + end * (depth / 2 - 0.05),
      });
  // Ấm giỏ: the pot sits in a basket that keeps it warm, its spout looks out.
  const basket = turned(
    [
      [0.09, 0],
      [0.125, 0.05],
      [0.125, 0.14],
      [0.1, 0.19],
      [0, 0.2],
    ],
    12,
  );
  const pot = { x: -0.18, y: top, z };
  prop.shape(basket, PALETTE.straw, pot);
  prop.shape(tube([0.1, 0.13, 0], [0.19, 0.19, 0], 0.018, 5), PALETTE.wallWhite, pot);
  prop.shape(tube([-0.1, 0.17, 0], [0.1, 0.17, 0], 0.012, 5), PALETTE.bark, {
    ...pot,
    y: top + 0.06,
  });
  for (const [x, dz] of [
    [0.06, -0.12],
    [0.16, -0.02],
    [0.05, 0.09],
  ] as const)
    prop.cylinder('#8FB6C9', 0.024, 0.04, { x, y: top, z: z + dz, topRadius: 0.034, sides: 9 });
  const vase = turned(
    [
      [0.035, 0],
      [0.055, 0.05],
      [0.022, 0.12],
      [0.03, 0.15],
    ],
    10,
  );
  const stand = { x: 0.31, y: top, z: z + 0.07 };
  prop.shape(vase, '#3F7FB5', stand);
  for (const [dx, dz, high, color] of [
    [0, 0, 0.3, PALETTE.plasticRed],
    [0.05, 0.02, 0.26, PALETTE.gold],
    [-0.04, 0.03, 0.27, '#E8B7A8'],
  ] as const) {
    prop.shape(tube([0, 0.14, 0], [dx, high, dz], 0.006, 4), PALETTE.leafGreen, stand);
    const flower = { x: stand.x + dx, y: top + high, z: stand.z + dz };
    prop.shape(new SphereGeometry(0.035, 7, 5).scale(1, 0.7, 1), color, flower);
  }
}
