import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { applyBoxUv } from '../surfaces';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addBanyanRoots } from './banyan';
import { faceted, tube, turned, type Point } from './shapes';

/**
 * Clump of leaves: a faceted ball whose corners are pushed in and out, so no two clumps are alike
 * and none is a perfect sphere. `seed` selects the irregularity.
 */
export function createFoliage(radius: number, seed: number): BufferGeometry {
  const clump = new IcosahedronGeometry(radius, 1);
  const positions = clump.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    // Corners shared between faces are stored once per face; rounding gives them the same push.
    const key = [x, y, z].map((value) => Math.round((value / radius) * 100));
    const wave = Math.sin(
      (key[0] ?? 0) * 12.9898 + (key[1] ?? 0) * 78.233 + (key[2] ?? 0) * 37.719 + seed,
    );
    const noise = wave * 43758.5453;
    const push = 0.84 + (noise - Math.floor(noise)) * 0.32;
    positions.setXYZ(i, x * push, y * push, z * push);
  }
  // The geometry has no shared vertices, so this yields one flat normal per facet.
  clump.computeVertexNormals();
  return clump;
}

/** Adds a clump of leaves to a prop. */
export function addFoliage(prop: PropBuilder, color: string, radius: number, at: Offset): void {
  const seed = (at.x ?? 0) * 7.1 + (at.y ?? 0) * 13.3 + (at.z ?? 0) * 17.7 + radius * 31;
  prop.shape(createFoliage(radius, seed), color, at);
}

/** A tree within reach is pruned this much higher, in units of its scale. */
const STREET_TREE_LIFT = 0.35;
/** Anything that blocks the way is at least this tall, so that nobody ends up standing on it. */
const MIN_BLOCKING_HEIGHT = 2.4;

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
  world.place(origin, (prop) => {
    const trunk = (2 + lift) * scale;
    if (solid) prop.solidCylinder(0.2 * scale, Math.max(trunk, MIN_BLOCKING_HEIGHT));
    prop.cylinder(PALETTE.bark, 0.2 * scale, trunk, { topRadius: 0.11 * scale, sides: 8 });
    const crown = [
      [PALETTE.deepFoliage, 1.25, 0, 2.7, 0],
      [PALETTE.leafGreen, 0.95, 0.75, 3.2, 0.3],
      [PALETTE.leafGreen, 0.85, -0.8, 2.95, 0.25],
      [PALETTE.leafLight, 0.75, -0.3, 3.6, -0.35],
      [PALETTE.deepFoliage, 0.8, 0.2, 2.6, -0.85],
    ] as const;
    for (const [color, radius, x, y, z] of crown) {
      const at = { x: x * scale, y: (y + lift) * scale, z: z * scale };
      addFoliage(prop, color, radius * scale, at);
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
  [PALETTE.leafGreen, 1.9, 0, 7.1, 0],
  [PALETTE.leafLight, 1.3, 1.2, 7.85, -0.7],
  [PALETTE.leafLight, 1.25, -1.1, 7.8, 0.9],
  ...ring(5, 2.5, 6.3, 1.6, 0.3, [PALETTE.deepFoliage, PALETTE.leafGreen]),
  ...ring(5, 3.25, 5.75, 1.25, 0.95, [PALETTE.leafGreen, PALETTE.deepFoliage]),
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

    const trunk = turned(
      [
        [0.56, SEAT_HEIGHT],
        [0.47, 0.95],
        [0.43, 1.8],
        [0.41, 2.7],
        [0.45, 3.3],
        [0.36, 3.9],
        [0, 4],
      ],
      9,
    );
    prop.shape(trunk, PALETTE.bark);
    for (const limb of SHADE_LIMBS) prop.shape(tube(SHADE_FORK, limb, 0.27, 6, 0.12), PALETTE.bark);
    if (banyan) addBanyanRoots(prop, SHADE_FORK, SHADE_LIMBS, SEAT_HEIGHT, SHADE_TRUNK_RADIUS);
    for (const [color, radius, x, y, z] of SHADE_CROWN)
      addFoliage(prop, color, radius, { x, y, z });
  });
}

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

const LEAF_LENGTH = 1.7;

/**
 * Banana plant with arching leaves, about 3 m tall at scale 1.6. With `solid` its stem blocks the
 * way; the soft leaves droop to head height and are brushed through.
 */
export function addBananaPlant(
  world: WorldBuilder,
  { scale, solid = false, ...origin }: Offset & { scale: number; solid?: boolean },
): void {
  world.place(origin, (prop) => {
    if (solid) prop.solidCylinder(0.14 * scale, MIN_BLOCKING_HEIGHT);
    prop.cylinder(PALETTE.leafLight, 0.14 * scale, 1.5 * scale, {
      topRadius: 0.09 * scale,
      sides: 8,
    });
    for (let i = 0; i < 7; i += 1) {
      const leaf = createLeaf(0.75 + (i % 3) * 0.2).scale(scale, scale, scale);
      prop.shape(leaf, i % 2 === 0 ? PALETTE.banana : PALETTE.leafGreen, {
        y: 1.42 * scale,
        yaw: (i / 7) * Math.PI * 2,
      });
    }
  });
}

/** Thin blade along +X that rises, then droops and tapers towards the tip. */
function createLeaf(lift: number): BoxGeometry {
  const leaf = new BoxGeometry(LEAF_LENGTH, 0.03, 0.42, 6, 1, 2);
  leaf.translate(LEAF_LENGTH / 2, 0, 0);
  const positions = leaf.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const t = positions.getX(i) / LEAF_LENGTH;
    const fold = Math.abs(positions.getZ(i)) * 0.35;
    positions.setY(i, positions.getY(i) + fold + LEAF_LENGTH * (lift * t - (lift + 0.25) * t * t));
    positions.setZ(i, positions.getZ(i) * (1 - 0.7 * t * t));
  }
  leaf.computeVertexNormals();
  return leaf;
}
