import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { Facets, ringOf } from './facets';
import { faceted, turned, type Point } from './shapes';
import { seedAt } from './variation';

const SIDES = 14;
/** Outline of the dome from the ground up: `[radius, height]`. */
const DOME = [
  [3.05, 0],
  [3.25, 0.9],
  [3.3, 1.9],
  [3.1, 3.1],
  [2.6, 4.3],
  [1.85, 5.3],
  [1.15, 5.9],
  [1.05, 6.5],
] as const;
const DOOR = { width: 1.25, height: 1.7, depth: 0.8 } as const;

/**
 * Lò gạch: a beehive kiln of old brick with moss at its foot, soot at its mouth and a stoke hole
 * towards -Z. Nobody gets in.
 */
export function addBrickKiln(world: WorldBuilder, origin: Offset): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(3.2, 6.4);
    prop.solidBox(DOOR.width + 0.7, 2.5, 1, { z: -3.2 });
    const bands = [PALETTE.moss, PALETTE.brick, PALETTE.laterite, PALETTE.brick, PALETTE.laterite];
    DOME.slice(1).forEach((upper, index) => {
      const lower = DOME[index] ?? upper;
      const color = bands[index] ?? PALETTE.roofDark;
      prop.shape(faceted(turned([lower, upper], SIDES)), color);
    });
    prop.cylinder(PALETTE.rubber, 0.98, 0.05, { y: 6.32, sides: SIDES });

    // The stoke hole: a porch of brick round an arch of soot.
    const front = -3.2 - DOOR.depth / 2;
    for (const side of [-1, 1]) {
      const x = side * (DOOR.width / 2 + 0.17);
      prop.box(PALETTE.white, 0.34, DOOR.height, DOOR.depth, { x, z: -3.2 }, 'brick');
    }
    const lintel = { y: DOOR.height, z: -3.2 };
    prop.box(PALETTE.white, DOOR.width + 0.68, 0.45, DOOR.depth, lintel, 'brick');
    prop.box(PALETTE.rubber, DOOR.width, DOOR.height, 0.1, { z: front + 0.25 });
  });
}

/** A stack of fresh bricks, low enough to climb, or taller than anybody jumps. */
export function addBrickStack(
  world: WorldBuilder,
  {
    length = 2.2,
    tall = false,
    ...origin
  }: Offset & { readonly length?: number; readonly tall?: boolean },
): void {
  const height = tall ? 2.45 : 0.95;
  world.place(origin, (prop) => {
    prop.solidBox(length, height, 1);
    prop.box(PALETTE.white, length, height - 0.12, 1, {}, 'brick');
    prop.box(PALETTE.roofTerracotta, length - 0.35, 0.12, 0.8, { x: 0.1, y: height - 0.12 });
  });
}

/** A heap of rice husks to fire the kiln with: soft, and in nobody's way. */
export function addHuskHeap(
  world: WorldBuilder,
  { radius = 1.6, ...origin }: Offset & { readonly radius?: number },
): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, radius));
  world.place(origin, (prop) => {
    const heap = new Facets();
    const rough = (points: Point[]): Point[] =>
      points.map(([x, y, z]) => {
        const scale = 0.88 + random() * 0.24;
        return [x * scale, y, z * scale];
      });
    const inside: Point = [0, -1, 0];
    const foot = rough(ringOf(11, radius, -0.05));
    const middle = rough(ringOf(11, radius * 0.62, radius * 0.26));
    heap.band(foot, middle, inside).fan([0.1, radius * 0.44, 0], middle, inside);
    prop.shape(heap.build(), PALETTE.bund);
  });
}
