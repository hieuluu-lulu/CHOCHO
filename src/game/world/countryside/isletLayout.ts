import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import { area } from '../neighborhood/layout';
import type { Hollow, Rise } from '../terrain/Landscape';
import type { Way } from '../terrain/Way';

/**
 * The cồn: a long island in the river across from the landing, with a village of its own on it.
 * A street of shops runs from the ferry to the old banyan; on its north side, behind a gate of
 * palm leaves, a family keeps the day of its grandfather. North is up.
 *
 *   x = -294        -266          -244   -227   -210    -196    -180
 *                    .-~~~~~~~~~~~~~~~~~~~~~~~~~-.
 *                .-~    way round, gardens, bamboo  ~-.
 *             .'      houses    houses     houses       '.
 *   z = -36  /  ========== north lane ================    \
 *           |         |      |            |      | open    |
 *           |         | lane | house with | lane | grass   |
 *           |  banyan |      | the feast  |      | (kites) |
 *           |  shrine  shops shops gate shops shops square  ~
 *   z = 6   |    o   =========== the street ===========     === landing ~ ferry ~
 *           |          shops shops  shops shops shops square ~
 *   z = 22   \  ========== south lane ===============     /
 *             '.    houses     houses   mango orchard   .'
 *                '-.         way round               .-'
 *                    '-~~~~~~~~~~~~~~~~~~~~~~~~~~~-'
 */
export const ISLET = { x: -234, z: -12, halfX: 60, halfZ: 78, height: 0.7, run: 5 } as const;
/** The landing: its foot on the sand, and how far it reaches out. */
export const ISLET_LANDING = { x: -176.4, z: 5.9, length: 6, width: 2.4 } as const;
/** One can wade into the river this far from the edge of the sand. */
export const ISLET_SHALLOWS = 2.8;

/** The street of shops, wall to wall; both rows stand along it, this deep. */
export const STREET: Bounds = area(-266, 2.1, -197, 9.9);
export const SHOP_DEPTH = 7;
/** Lanes that cross it: where their middle runs, and how wide they are between the shops. */
export const CROSS_LANES = { east: -210, west: -244, width: 3.2 } as const;
/** The square where the ferry's passengers come ashore, and what joins it to the landing. */
export const FERRY_SQUARE: Bounds = area(-197, -7, -184.6, 19);
export const FERRY_WALK: Bounds = area(-184.6, 1, -182.4, 10.8);
/** At the far end of the street, round the old banyan. */
export const BANYAN_SQUARE: Bounds = area(-278, -3, -266, 15);
export const ISLET_BANYAN = { x: -273, z: 6 } as const;
export const NORTH_LANE: Bounds = area(-270, -37.4, -202, -34);
export const SOUTH_LANE: Bounds = area(-268, 21, -197, 24);

/** The yard of the family that keeps the day, its gate on the street, and its house. */
export const FEAST_YARD: Bounds = area(-241.4, -33.4, -212.6, -4.9);
export const FEAST_GATE = { x: -227, width: 4.8 } as const;
export const FEAST_HOUSE = { x: -227, z: -28 } as const;

export const KITE_STAND = { x: -196.4, z: -25 } as const;
/** The other stand of kites is where the herd boys are. */
export const PASTURE_KITES = { x: 91.4, z: -113.6 } as const;
/** Mango trees stand here in rows; the hut beside them is that of whoever minds them. */
export const ORCHARD: Bounds = area(-226, 29.4, -206, 46);
export const ISLET_HUT = { x: -208, z: 28.6 } as const;

const HIGH = ISLET.height + 0.03;

export const ISLET_WAYS: readonly Way[] = [
  {
    id: 'islet-landing',
    width: 2.6,
    bank: 0.55,
    nodes: [
      [ISLET_LANDING.x - 0.9, ISLET_LANDING.z, 0.16],
      [-181, ISLET_LANDING.z, HIGH - 0.04],
      [-183.2, ISLET_LANDING.z, HIGH - 0.06],
    ],
  },
  {
    // From the square all the way round the village and back to it.
    id: 'islet-round',
    width: 2.4,
    bank: 0.55,
    nodes: [
      [-188, -6.6, HIGH - 0.02],
      [-185.4, -14, HIGH],
      [-184.6, -24, HIGH],
      [-187.5, -36, HIGH],
      [-194, -50, HIGH],
      [-206, -64, HIGH],
      [-222, -74, HIGH],
      [-238, -76, HIGH],
      [-254, -69.5, HIGH],
      [-268, -56, HIGH],
      [-277, -38, HIGH],
      [-282, -18, HIGH],
      [-282.5, 4, HIGH],
      [-278, 24, HIGH],
      [-268, 40, HIGH],
      [-252, 50.5, HIGH],
      [-234, 53.5, HIGH],
      [-216, 50, HIGH],
      [-202, 40, HIGH],
      [-192.5, 28, HIGH],
      [-190, 18.6, HIGH - 0.02],
    ],
  },
];

export const ISLET_RISES: readonly Rise[] = [
  { id: 'islet', shape: 'round', ...ISLET, edge: PALETTE.sand },
];

/** The river round it, as far as anybody can wade. */
export const ISLET_HOLLOWS: readonly Hollow[] = [
  {
    ...area(
      ISLET.x - ISLET.halfX - 8,
      ISLET.z - ISLET.halfZ - 8,
      ISLET.x + ISLET.halfX + 8,
      ISLET.z + ISLET.halfZ + 8,
    ),
    depth: 0.36,
  },
];

/** How far inside the edge of the sand a spot lies; negative in the water. */
export function insideIslet(x: number, z: number): number {
  const { halfX, halfZ } = ISLET;
  return (1 - Math.hypot((x - ISLET.x) / halfX, (z - ISLET.z) / halfZ)) * Math.min(halfX, halfZ);
}
