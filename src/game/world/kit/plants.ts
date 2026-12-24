import { CylinderGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { addClump } from '../foliage/clump';
import { applyBoxUv } from '../surfaces';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { addBanyanRoots } from './banyan';
import { bough } from './bough';
import { faceted, type Point } from './shapes';
import { seedAt } from './variation';

/** A tree within reach is pruned this much higher, in units of its scale. */
const STREET_TREE_LIFT = 0.35;
/** Anything that blocks the way is at least this tall, so that nobody ends up standing on it. */
const MIN_BLOCKING_HEIGHT = 2.4;
/** No leaf of a tree within reach hangs lower than this. */
const CROWN_FLOOR = 2.25;
/** Boughs of the crown at scale 1: `[colour, radius, x, y, z]`, dense below, lighter on top. */
const CROWN: readonly (readonly [string, number, number, number, number])[] = [
  [PALETTE.crownShade, 0.92, 0.05, 2.6, 0],
  [PALETTE.leafGreen, 0.86, 0.95, 2.72, 0.3],
  [PALETTE.leafGreen, 0.82, -0.9, 2.66, 0.42],
  [PALETTE.crownShade, 0.8, 0.25, 2.62, -0.95],
  [PALETTE.leafGreen, 0.72, -0.72, 2.95, -0.62],
  [PALETTE.leafLight, 0.84, 0.12, 3.45, 0.12],
  [PALETTE.leafLight, 0.6, 0.62, 3.25, -0.42],
];

/**
 * Broad-crowned tree, about 4.5 m tall at scale 1. Without `solid` it is decoration and has to
 * stand out of reach. With it the trunk blocks the way and the crown starts higher up; give a
 * tree within reach a scale of 1.5 or more, which keeps its leaves above 2.2 m: over the head of
 * a jumping player.
 */
export function addTree(
  world: WorldBuilder,
  { scale, solid = false, ...origin }: Offset & { scale: number; solid?: boolean },
): void {
  const lift = solid ? STREET_TREE_LIFT : 0;
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, scale));
  world.place({ ...origin, yaw: (origin.yaw ?? 0) + random() * Math.PI * 2 }, (prop) => {
    const trunk = (2 + lift) * scale;
    if (solid) prop.solidCylinder(0.2 * scale, Math.max(trunk, MIN_BLOCKING_HEIGHT));
    const at = (x: number, y: number, z: number): Point => [x * scale, y * scale, z * scale];
    // It leans a little one way and back again, over roots that spread at its foot.
    const lean = 0.03 + random() * 0.03;
    const fork = at(0.02, 1.62 + lift, 0);
    prop.sheet(
      bough(
        [at(0, 0, 0), at(lean * 0.4, 0.22, 0), at(lean, 0.9 + lift / 2, 0), fork],
        [0.14, 0.13, 0.115, 0.11].map((girth) => girth * scale),
        { roots: [5, 0.38], sides: 10 },
      ),
      PALETTE.bark,
    );
    const cell = random() < 0.5 ? CELLS.broad : CELLS.small;
    const jitter = (reach: number): number => (random() - 0.5) * reach;
    for (const [color, radius, x, y, z] of CROWN) {
      const [toX, toY, toZ] = [x + jitter(0.3), y + lift + jitter(0.24), z + jitter(0.3)];
      const size = radius * (0.92 + random() * 0.22);
      const middle: Point = [
        (toX * 0.45 + 0.02) * scale,
        (fork[1] / scale + (toY - fork[1] / scale) * 0.62) * scale,
        toZ * 0.45 * scale,
      ];
      prop.sheet(
        bough([fork, middle, at(toX, toY, toZ)], [0.075 * scale, 0.05 * scale, 0.02 * scale], {
          sides: 5,
        }),
        PALETTE.bark,
      );
      addClump(
        prop,
        color,
        size * scale,
        { x: toX * scale, y: toY * scale, z: toZ * scale },
        { cell, flat: 0.86, floor: solid ? CROWN_FLOOR : 0.5 },
      );
    }
  });
}

/** Radius of the round seat at the foot of the shade tree. */
export const SHADE_TREE_RING = 1.55;
const SEAT_HEIGHT = 0.5;
const SEAT_SIDES = 12;
const SHADE_TRUNK_RADIUS = 0.45;
/** No leaf hangs lower than this, and the camera does not rise into the crown above it. */
const SHADE_CROWN_UNDERSIDE = 4.2;
const SHADE_CROWN_RADIUS = 4.5;
const SHADE_CROWN_TOP = 9.4;
/** Where the trunk divides into limbs. */
const SHADE_FORK: Point = [0, 3.5, 0];
const SHADE_LIMBS: readonly Point[] = [
  [1.9, 5.7, 0.5],
  [-1.5, 5.9, 1.2],
  [-0.9, 5.8, -1.8],
  [1, 6, -1.5],
  [0.1, 6.8, 0.1],
];
/** Clumps of the crown: `[colour, radius, x, y, z]`, dense below and lighter towards the top. */
const SHADE_CROWN: readonly (readonly [string, number, number, number, number])[] = [
  [PALETTE.leafGreen, 1.7, 0, 7.1, 0],
  [PALETTE.leafLight, 1.25, 1.2, 7.75, -0.7],
  [PALETTE.leafLight, 1.2, -1.1, 7.7, 0.9],
  [PALETTE.leafLight, 1, 0.3, 8.1, 0.9],
  ...ring(6, 2.4, 6.4, 1.5, 0.3, [PALETTE.crownShade, PALETTE.leafGreen]),
  ...ring(7, 3.2, 5.7, 1.15, 0.95, [PALETTE.leafGreen, PALETTE.crownShade]),
];

/**
 * The old tree a courtyard is built around, about 9 m tall: a thick trunk that divides into limbs
 * under a broad crown, and a round brick seat around its foot. The seat is a place to stand. With
 * `banyan` it is a cây đa, with aerial roots hanging from its limbs and grown onto its trunk.
 */
export function addShadeTree(
  world: WorldBuilder,
  { banyan = false, ...origin }: Offset & { readonly banyan?: boolean },
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(SHADE_TREE_RING, SEAT_HEIGHT);
    prop.solidCylinder(SHADE_TRUNK_RADIUS, SHADE_CROWN_UNDERSIDE);
    prop.solidCylinder(SHADE_CROWN_RADIUS, SHADE_CROWN_TOP - SHADE_CROWN_UNDERSIDE, {
      y: SHADE_CROWN_UNDERSIDE,
    });

    // The seat has twelve flat sides, turned so that none of them faces a diagonal: every side
    // then takes its bricks from one direction only.
    const coping = 0.08;
    const brickwork = SEAT_HEIGHT - coping;
    const sides = seatRing(SHADE_TREE_RING - 0.05, brickwork);
    applyBoxUv(sides, 'brick');
    prop.shape(sides, PALETTE.white, { y: brickwork / 2 }, 'brick');
    const top = seatRing(SHADE_TREE_RING - 0.02, coping);
    applyBoxUv(top, 'plaster');
    prop.shape(top, PALETTE.stone, { y: brickwork + coping / 2 }, 'plaster');
    prop.cylinder(PALETTE.soil, 1.1, 0.012, { y: SEAT_HEIGHT, sides: SEAT_SIDES });

    const [x, y, z] = SHADE_FORK;
    prop.sheet(
      bough(
        [
          [0, SEAT_HEIGHT, 0],
          [0, 0.8, 0],
          [0.02, 1.7, 0.02],
          [-0.02, 2.7, 0],
          [x, y + 0.25, z],
        ],
        [0.44, 0.42, 0.39, 0.38, 0.4],
        { sides: 14, roots: [7, 0.3], times: 1 },
      ),
      PALETTE.bark,
    );
    for (const [toX, toY, toZ] of SHADE_LIMBS) {
      // Limbs rise steeply out of the fork and then bend outwards.
      const bend: Point = [toX * 0.42, y + (toY - y) * 0.6, toZ * 0.42];
      // It ends in the bough of leaves that is nearest.
      const end = SHADE_CROWN.map(([, , ...middle]): Point => middle).reduce((best, middle) =>
        distance(middle, [toX, toY, toZ]) < distance(best, [toX, toY, toZ]) ? middle : best,
      );
      prop.sheet(
        bough([[x, y - 0.35, z], bend, [toX, toY, toZ], end], [0.27, 0.2, 0.12, 0.03], {
          sides: 7,
        }),
        PALETTE.bark,
      );
    }
    if (banyan) addBanyanRoots(prop, SHADE_FORK, SHADE_LIMBS, SEAT_HEIGHT, SHADE_TRUNK_RADIUS);
    SHADE_CROWN.forEach(([color, radius, atX, atY, atZ], index) => {
      const cell = index % 3 === 0 ? CELLS.broad : CELLS.small;
      const at = { x: atX, y: atY, z: atZ };
      addClump(prop, color, radius, at, { cell, floor: SHADE_CROWN_UNDERSIDE, flat: 0.9 });
    });
  });
}

const distance = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Clumps of one size in a circle around the trunk. */
function ring(
  count: number,
  distance: number,
  y: number,
  radius: number,
  turn: number,
  colors: readonly [string, string],
): (readonly [string, number, number, number, number])[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = turn + (index / count) * Math.PI * 2;
    const color = colors[index % 2] ?? colors[0];
    return [color, radius, Math.cos(angle) * distance, y, Math.sin(angle) * distance] as const;
  });
}

/** Flat-sided ring of the seat, its sides `radius` from the middle, centred on y = 0. */
function seatRing(radius: number, height: number): BufferGeometry {
  const corner = radius / Math.cos(Math.PI / SEAT_SIDES);
  return faceted(
    new CylinderGeometry(corner, corner, height, SEAT_SIDES).rotateY(Math.PI / SEAT_SIDES),
  );
}
