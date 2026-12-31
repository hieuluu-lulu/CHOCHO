import { BoxGeometry, ConeGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { ellipsoid } from '../../../utils/ellipsoid';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { tube, turned, type Point } from './shapes';

/** What makes a street busy besides its people: vendors on the ground, low tables, pennants. */

export type VendorGoods = 'greens' | 'fruit' | 'fish' | 'flowers' | 'eggs' | 'bread';

export const lump = (x: number, y = x, z = x): BufferGeometry => ellipsoid(x, y, z, 0);

export const HEAPS: Readonly<
  Record<VendorGoods, readonly (readonly [color: string, size: number])[]>
> = {
  greens: [
    [PALETTE.leafGreen, 0.13],
    [PALETTE.leafLight, 0.12],
    ['#E27B36', 0.09],
  ],
  fruit: [
    ['#F0A23A', 0.1],
    ['#C9364A', 0.09],
    ['#E9D24F', 0.11],
  ],
  fish: [
    ['#9FB4BD', 0.1],
    ['#C7D3D6', 0.09],
    ['#D98A6C', 0.08],
  ],
  flowers: [
    ['#EF6F92', 0.1],
    ['#F6D55C', 0.1],
    ['#FFFFFF', 0.09],
  ],
  eggs: [
    ['#F3E3CC', 0.06],
    ['#DDB48C', 0.06],
    ['#F8F3E8', 0.06],
  ],
  bread: [
    ['#D9A057', 0.09],
    ['#C98B43', 0.09],
    ['#E5B56F', 0.08],
  ],
};

/**
 * Somebody's shop on the ground: a mat with three baskets full of what they sell, under a striped
 * parasol. It opens towards -Z; whoever sells sits behind it, at z = 0.75.
 */
export function addStreetVendor(
  world: WorldBuilder,
  { goods, color, ...origin }: Offset & { readonly goods: VendorGoods; readonly color: string },
): void {
  world.place(origin, (prop) => {
    // Clear of the paving under it, or the two would flicker.
    prop.box('#D9B45F', 1.9, 0.045, 1.15, { z: -0.1 });
    prop.box('#B5483C', 1.9, 0.051, 0.07, { z: -0.58 });
    prop.box('#B5483C', 1.9, 0.051, 0.07, { z: 0.38 });
    prop.solidBox(1.7, 0.3, 0.7, { z: -0.12 });
    HEAPS[goods].forEach(([tone, size], index) => {
      const x = (index - 1) * 0.58;
      const z = -0.12 + (index % 2) * -0.06;
      const basket = turned(
        [
          [0.17, 0.045],
          [0.27, 0.2],
          [0.24, 0.21],
        ],
        9,
      );
      prop.shape(basket, PALETTE.straw, { x, z });
      prop.shape(new CylinderGeometry(0.23, 0.23, 0.02, 9), PALETTE.strawShade, { x, y: 0.17, z });
      for (let piece = 0; piece < 7; piece += 1) {
        const angle = piece * 2.4;
        const reach = piece === 0 ? 0 : 0.14;
        const at = {
          x: x + Math.cos(angle) * reach,
          y: 0.2 + (piece === 0 ? size : size * 0.4),
          z: z + Math.sin(angle) * reach,
        };
        const shape =
          goods === 'fish' || goods === 'bread'
            ? lump(size * 0.55, size * 0.5, size * 1.5)
            : lump(size);
        prop.shape(shape, tone, at);
      }
    });
    addParasol(prop, color, { x: 0.95, z: 0.62 });
  });
}

/** Dù: a big striped parasol on a pole, high enough to walk under. */
export function addParasol(
  prop: PropBuilder,
  color: string,
  { x, z }: { x: number; z: number },
): void {
  const [height, radius, sides] = [2.5, 1.45, 10];
  prop.shape(tube([x, 0, z], [x, height, z], 0.03, 5), PALETTE.steel);
  prop.cylinder(PALETTE.stone, 0.2, 0.12, { x, z, sides: 8 });
  prop.solidCylinder(0.08, height, { x, z });
  const [near, far] = [new Facets(), new Facets()];
  const top: Point = [0, height + 0.12, 0];
  for (let side = 0; side < sides; side += 1) {
    const corner = (at: number): Point => {
      const angle = (at / sides) * Math.PI * 2;
      return [Math.cos(angle) * radius, height - 0.42, Math.sin(angle) * radius];
    };
    const cloth = side % 2 === 0 ? near : far;
    const [a, b] = [corner(side), corner(side + 1)];
    cloth.triangle(top, a, b, [0, 0, 0]);
    // Seen from under it as well.
    cloth.triangle(top, a, b, [0, 9, 0]);
  }
  prop.shape(near.build(), color, { x, z });
  prop.shape(far.build(), PALETTE.wallWhite, { x, z });
}

/** Height of the seat of a low plastic stool. */
export const STOOL_HEIGHT = 0.28;
/** Stools stand round their table on this circle, one at every quarter turn. */
export const STOOL_REACH = 0.78;

/** Bàn nhựa: a low table with four stools round it, for tea, coffee or a bowl of noodles. */
export function addStoolTable(
  world: WorldBuilder,
  { color, ...origin }: Offset & { readonly color: string },
): void {
  world.place(origin, (prop) => {
    prop.solidBox(0.72, 0.45, 0.72);
    prop.box(color, 0.72, 0.05, 0.72, { y: 0.4 });
    for (const x of [-0.29, 0.29])
      for (const z of [-0.29, 0.29]) prop.box(color, 0.06, 0.4, 0.06, { x, z });
    // Bowls, a teapot and a pot of chopsticks.
    for (const [x, z] of [
      [-0.2, 0.05],
      [0.2, -0.05],
    ] as const)
      prop.shape(
        turned(
          [
            [0.04, 0],
            [0.1, 0.07],
            [0.085, 0.07],
            [0, 0.05],
          ],
          8,
        ),
        PALETTE.wallWhite,
        { x, y: 0.45, z },
      );
    prop.cylinder('#7A4632', 0.06, 0.11, { x: 0.02, y: 0.45, z: 0.18, sides: 7 });
    prop.cylinder(PALETTE.bambooOld, 0.035, 0.1, { x: 0.02, y: 0.45, z: -0.2, sides: 6 });
    for (let turn = 0; turn < 4; turn += 1) {
      const angle = (turn * Math.PI) / 2;
      const [x, z] = [Math.sin(angle) * STOOL_REACH, Math.cos(angle) * STOOL_REACH];
      const seat = turned(
        [
          [0.17, 0],
          [0.13, STOOL_HEIGHT],
          [0, STOOL_HEIGHT],
        ],
        8,
      );
      prop.shape(seat, turn % 2 ? PALETTE.plasticRed : PALETTE.plasticBlue, { x, z });
    }
  });
}

const PENNANTS = ['#D8432F', '#F2B632', '#2F9E8F', '#E86F9A', '#F8F3E6', '#4C82C4'];

/** Cờ dây: a string of pennants from one spot to another, high over the street. */
export function addBunting(
  world: WorldBuilder,
  { from, to, sag = 0.5 }: { readonly from: Point; readonly to: Point; readonly sag?: number },
): void {
  world.place({}, (prop) => {
    const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const length = Math.hypot(dx, dz);
    const count = Math.max(4, Math.round(length / 0.62));
    const at = (share: number): Point => [
      from[0] + dx * share,
      from[1] + dy * share - Math.sin(share * Math.PI) * sag,
      from[2] + dz * share,
    ];
    const flags = PENNANTS.map(() => new Facets());
    for (let index = 0; index < count; index += 1) {
      const [a, b] = [at(index / count), at((index + 1) / count)];
      prop.shape(tube(a, b, 0.012, 3), PALETTE.wallWhite);
      const [p, q] = [at((index + 0.14) / count), at((index + 0.86) / count)];
      const tip: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.42, (p[2] + q[2]) / 2];
      const [nx, nz] = [(-dz / length) * 2, (dx / length) * 2];
      const flag = flags[index % flags.length];
      flag?.triangle(p, q, tip, [tip[0] + nx, tip[1], tip[2] + nz]);
      flag?.triangle(p, q, tip, [tip[0] - nx, tip[1], tip[2] - nz]);
    }
    flags.forEach((flag, index) => {
      if (!flag.isEmpty) prop.shape(flag.build(), PENNANTS[index] ?? PALETTE.plasticRed);
    });
  });
}

/** Đèn lồng: a silk lantern that hangs from a spot. */
export function addLantern(
  prop: PropBuilder,
  color: string,
  at: { readonly x: number; readonly y: number; readonly z: number },
): void {
  const { x, y, z } = at;
  prop.shape(tube([x, y, z], [x, y - 0.14, z], 0.008, 3), PALETTE.woodDark);
  prop.shape(
    turned(
      [
        [0.05, -0.44],
        [0.15, -0.36],
        [0.18, -0.27],
        [0.13, -0.18],
        [0.05, -0.13],
      ],
      8,
    ),
    color,
    at,
  );
  prop.shape(new ConeGeometry(0.035, 0.18, 4).rotateX(Math.PI), '#E8B53C', { x, y: y - 0.54, z });
  prop.shape(new BoxGeometry(0.1, 0.03, 0.1), PALETTE.woodDark, { x, y: y - 0.12, z });
}
