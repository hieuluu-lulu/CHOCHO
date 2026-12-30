import type { HeistPlace } from '../../pastimes/heist/HeistPlace';
import { area, FACING } from '../neighborhood/layout';
import type { Way } from '../terrain/Way';

/**
 * The house of ông Cửu, all by itself among the paddies behind the hamlet: to the west of the middle
 * path, with a hedge round its yard. North is up.
 *
 *    x = -20.5      -16.5                          -5        1   path
 *       ____________ footpath ______________________________/
 *      +--------------hole--------------------------+     |
 *      | jackfruit   heap  straw           cistern  |   basket, those with a bare foot
 *      |            wood                            |     |
 *      |  +-------+ jars                     bricks |  ___/
 *      |  | house |           screen                gate __ lane
 *      |  +-------+ block         washing line      |
 *      +--------------------------------------------+
 */
export const DOG_YARD = area(-20.5, -77, -5, -61.5);
/**
 * What the paddies leave to it: a way round the hedge as well, and the ground before the gate, up to
 * the path. In the west and the south it ends with the bunds that lie there anyway.
 */
export const DOG_YARD_GROUNDS = area(-24, -79.5, 1.8, -60);
/**
 * And the strip from there back to the hamlet, between the last bund and the path: of the plot that
 * was there only a corner would be left. It lies fallow.
 */
export const DOG_YARD_VERGE = area(-2.3, -60, 1.8, -48.3);
/** The hedge runs along the edges of the yard; it is so thick, and so high that nobody jumps it. */
export const DOG_YARD_HEDGE = { thickness: 0.8, height: 1.3 } as const;
/** The gate, in the hedge to the east; and the hole, in the one to the north. */
export const DOG_YARD_GATE = { z: -65, width: 2.4 } as const;
export const DOG_YARD_HOLE = { x: -16.5, width: 1.1 } as const;
export const DOG_YARD_HOUSE = area(-19.6, -69.6, -14.2, -62.4);

/** The sandals lie on an old mat: three rows of four pairs, as they were dropped. */
export const DOG_YARD_HEAP = { x: -17.6, z: -73.5 } as const;
const HEAP_PAIRS = Array.from({ length: 12 }, (_, pair) => ({
  x: DOG_YARD_HEAP.x + ((pair % 4) - 1.5) * 0.42 + (Math.floor(pair / 4) % 2) * 0.12,
  z: DOG_YARD_HEAP.z + (Math.floor(pair / 4) - 1) * 0.4,
  y: 0.03,
  yaw: pair * 2.399,
}));

/** How high the bricks are piled, and the two steps by which one gets up there, from the south. */
export const DOG_YARD_BRICKS = { height: 0.75, steps: [0.27, 0.52] } as const;

export const HEIST_PLACE: HeistPlace = {
  yard: DOG_YARD,
  // Measured so that whoever finds their way by a grid has a corner of it right in the hole.
  ground: area(DOG_YARD_GROUNDS.minX, DOG_YARD_GROUNDS.minZ, 1.5, DOG_YARD_GROUNDS.maxZ),
  lure: { x: -3.1, z: DOG_YARD_GATE.z, yaw: FACING.west },
  begging: {
    ven: { x: -6.9, z: -65 },
    khoang: { x: -6, z: -65.8 },
    coc: { x: -5.9, z: -64.3 },
  },
  lookout: { x: -3.8, z: -69.6, yaw: FACING.west, height: DOG_YARD_BRICKS.height },
  hole: { outside: { x: DOG_YARD_HOLE.x, z: -78.2 }, inside: { x: DOG_YARD_HOLE.x, z: -75.9 } },
  heap: HEAP_PAIRS,
  basket: { x: -1.9, z: -75.6 },
  meeting: { x: -1.5, z: -72.6 },
  kids: [
    { x: -2.7, z: -72, yaw: FACING.east },
    { x: -2.6, z: -73.2, yaw: FACING.east + 0.4 },
  ],
  victims: [
    { x: -3.2, z: -76.6, yaw: FACING.east },
    { x: -0.8, z: -76.9, yaw: FACING.north },
    { x: -0.4, z: -74.7, yaw: FACING.west },
  ],
  dogs: {
    ven: { x: -16.1, z: -72.6, yaw: FACING.east },
    khoang: { x: -11, z: -68.6, yaw: FACING.south },
    coc: { x: -9.4, z: -73, yaw: FACING.west },
  },
};

const HIGH = 0.25;
const FOOTPATH = { width: 1, bank: 0.55 } as const;
/** Both set out under the surface of the middle path. */
export const DOG_YARD_WAYS: readonly Way[] = [
  {
    // The lane to the gate, as wide as a cart.
    id: 'dog-yard',
    width: 2,
    bank: 0.55,
    nodes: [
      [3, -65.4, HIGH - 0.06],
      [-0.6, -64.8, 0.09],
      [-4.4, DOG_YARD_GATE.z, 0],
    ],
  },
  {
    // The bund round the back, which only children and dogs use: it goes by the hole.
    id: 'dog-yard-back',
    ...FOOTPATH,
    nodes: [
      [1.6, -79.2, HIGH - 0.06],
      [-1.4, -78.6, 0.12],
      [-7, -78.5, 0.12],
      [-12.4, -78.7, 0.12],
      [DOG_YARD_HOLE.x, -78.4, 0.1],
      [-20.6, -78.6, 0.12],
      [-22.8, -76.6, 0.12],
      [-23, -70, 0.12],
      [-22.9, -61, 0.1],
    ],
  },
];
