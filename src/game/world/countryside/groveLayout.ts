import type { Bounds } from '../../physics/CollisionWorld';
import { area } from '../neighborhood/layout';
import type { Hollow, Rise } from '../terrain/Landscape';
import type { Way } from '../terrain/Way';
import type { Canal } from '../water/waterSheet';

/**
 * Vườn cò: the land where the river's dyke ends. It comes down from the dyke into a wood of
 * bamboo, runs round a pond in which hundreds of egrets have their trees on an islet, and goes home
 * over the northern canal.
 *
 *     x = -80   -73              -34        -13         8       20      40
 *       ~   ~~~~~~~~~~~~~~~~~~~~~~~~ canal ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~c   z = -250
 *       ~  | .-- grove ----------------------.                          |a
 *       ~  | |   bamboo       |  walk        '---.                      |n
 *       ~  d |            .---+---hut----.        '--.    weavers       |a
 *    r  ~  y |   path    (   ~~~~~~~~~    )           |    of baskets   |l
 *    i  ~  k |    |     (    ~ islet ~     )          |                 |
 *    v  ~  e |    |      (   ~~~~~~~~~    )           |                 |
 *    e  ~  | |    '--.    '--------------'     .------+                 |
 *    r  ~  | |        '------- path ----------'       |                 |
 *       ~  |~~~~~~~~~~~~~~~~~~~~~ canal ~~~~~~~~~~ bridge ~~~~~~~~~~~~~~     z = -175
 *          | dyke                                     |
 *          +--- the way round the fields -------------+---
 */
export const GROVE: Bounds = area(-80, -250, 40, -175);
/** How wide the canals are that close it in the north and in the east. */
const CANAL = 3;

/** The pond, an oval, and the islet in the middle of it. */
export const GROVE_POND: Bounds = area(-34, -220, 8, -186);
export const ROOST_ISLET = { x: -13, z: -203, halfX: 6.6, halfZ: 5.8, height: 0.45 } as const;
/** The trees that the egrets live in. */
export const ROOST_TREES = [
  { x: -16.2, z: -203.4, yaw: 0.5, scale: 1.24 },
  { x: -9.8, z: -203, yaw: 2.6, scale: 1.4 },
  { x: -13.6, z: -199.4, yaw: 4.4, scale: 1.16 },
] as const;

/** From the northern shore a walk of bamboo leads out to a deck, from which one watches them. */
export const GROVE_WALK = { x: -13, z: -218.9, length: 5.2, width: 1.7, top: 0.28 } as const;
export const BIRD_HUT = { x: -13, z: -213.7, floor: GROVE_WALK.top } as const;

/** The bamboo bridge by which one gets home. */
export const GROVE_BRIDGE = { x: 20, z: -173.5, length: 6.6, width: 1.9, top: 0.9 } as const;

/** The yard of the basket weavers, on dry ground beside the way. */
export const WEAVERS_YARD: Bounds = area(24.6, -217.4, 37.4, -200.6);

const TRACK = { width: 3.4, bank: 0.55 } as const;
const PATH = { width: 1.8, bank: 0.55 } as const;
/** Height of a way above the ground, and of a footpath. */
const HIGH = 0.25;
const LOW = 0.14;
const LANDING = GROVE_BRIDGE.top - 0.04;

export const GROVE_WAYS: readonly Way[] = [
  {
    // The dyke goes on along the river, comes down in a long bow and runs through the bamboo.
    id: 'grove',
    ...TRACK,
    nodes: [
      [-67.4, -142, 3.1],
      [-71, -156, 3.2],
      [-73, -172, 3.2],
      [-73.6, -194, 3.2],
      [-72.4, -212, 3.2],
      [-67, -227, 3],
      [-57, -235.5, 1.9],
      [-46, -237.6, 0.7],
      [-36, -235.4, HIGH],
      [-22, -231, HIGH],
      [-8, -228.4, HIGH],
      [6, -223.4, HIGH],
      [15.4, -213.6, HIGH],
      [19.8, -201, HIGH],
      [21, -188, HIGH],
      [20, -181, 0.42],
      [GROVE_BRIDGE.x, GROVE_BRIDGE.z - GROVE_BRIDGE.length / 2 + 0.1, LANDING],
    ],
  },
  {
    // And back to the way round the fields.
    id: 'grove-south',
    ...TRACK,
    nodes: [
      [GROVE_BRIDGE.x, GROVE_BRIDGE.z + GROVE_BRIDGE.length / 2 - 0.1, LANDING],
      [20.2, -165, 0.36],
      [21, -154, HIGH],
      // Ends under the surface of the way round.
      [20, -142.6, HIGH - 0.06],
    ],
  },
  {
    // A footpath round the pond in the west and in the south.
    id: 'grove-shore',
    ...PATH,
    nodes: [
      [-37.4, -235.2, HIGH - 0.05],
      [-41.6, -224, LOW],
      [-42.6, -208, LOW],
      [-39.6, -193, LOW],
      [-28.4, -182, LOW],
      [-13, -179.8, LOW],
      [4, -182.4, LOW],
      [14, -187.6, LOW],
      [20.6, -192.4, HIGH - 0.05],
    ],
  },
  {
    // To the walk that leads out to the hut.
    id: 'grove-hut',
    ...PATH,
    nodes: [
      [-13.6, -229.6, HIGH - 0.05],
      [-13, -225, LOW],
      [-13, -221.2, 0.08],
    ],
  },
];

export const GROVE_RISES: readonly Rise[] = [
  { id: 'roost', shape: 'round', ...ROOST_ISLET, run: 2.6 },
  {
    id: 'weavers',
    shape: 'square',
    x: (WEAVERS_YARD.minX + WEAVERS_YARD.maxX) / 2,
    z: (WEAVERS_YARD.minZ + WEAVERS_YARD.maxZ) / 2,
    halfX: (WEAVERS_YARD.maxX - WEAVERS_YARD.minX) / 2,
    halfZ: (WEAVERS_YARD.maxZ - WEAVERS_YARD.minZ) / 2,
    height: 0.2,
    run: 0.6,
  },
];

export const GROVE_HOLLOWS: readonly Hollow[] = [{ ...GROVE_POND, round: true, depth: 0.42 }];

/** The canals beyond which nobody gets. */
export const GROVE_WATER: readonly Canal[] = [
  {
    ...area(GROVE.minX, GROVE.minZ - CANAL, GROVE.maxX + CANAL, GROVE.minZ),
    current: -0.55,
  },
  { ...area(GROVE.maxX, GROVE.minZ, GROVE.maxX + CANAL, GROVE.maxZ), current: -0.45 },
];

/** How far out from the middle of the pond a spot lies: 1 at its shore. */
export function acrossPond(x: number, z: number): number {
  const { minX, maxX, minZ, maxZ } = GROVE_POND;
  return Math.hypot(
    (x - (minX + maxX) / 2) / ((maxX - minX) / 2),
    (z - (minZ + maxZ) / 2) / ((maxZ - minZ) / 2),
  );
}
