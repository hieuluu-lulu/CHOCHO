import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import { area } from '../neighborhood/layout';
import type { Hollow, Rise } from '../terrain/Landscape';
import type { Way } from '../terrain/Way';

/**
 * The cồn: an island of river sand across the water from the landing, where the ferry puts in.
 * North is up.
 *
 *            .-~~~~~~~-.
 *          .'  bamboo   '.
 *         /   open grass  \
 *        |  (kite stand)   |
 *        |     hut & dog   |
 *        |                 ==== landing ~ ~ ~ ferry ~ ~ ~ village
 *         \  mango orchard/
 *          '.           .'
 *            '-~~~~~~~-'
 */
export const ISLET = { x: -172, z: -14, halfX: 30, halfZ: 42, height: 0.7, run: 5 } as const;
/** The landing: its foot on the sand, and how far it reaches out. */
export const ISLET_LANDING = { x: -146.4, z: 5.9, length: 6, width: 2.4 } as const;
/** One can wade into the river this far from the edge of the sand. */
export const ISLET_SHALLOWS = 2.8;
/** The hut of whoever minds the orchard, with the dog in front of it. */
export const ISLET_HUT = { x: -178.5, z: -8 } as const;
export const KITE_STAND = { x: -166.4, z: -25 } as const;
/** The other stand of kites is where the herd boys are. */
export const PASTURE_KITES = { x: 91.4, z: -113.6 } as const;
/** Mango trees stand here in rows. */
export const ORCHARD: Bounds = area(-192, 9.5, -156, 24);

const HIGH = ISLET.height + 0.03;

export const ISLET_WAYS: readonly Way[] = [
  {
    id: 'islet-landing',
    width: 2.6,
    bank: 0.55,
    nodes: [
      [ISLET_LANDING.x - 0.9, ISLET_LANDING.z, 0.16],
      [-151.6, 5.4, HIGH],
      [-159.4, 1.6, HIGH],
    ],
  },
  {
    // Once round the open middle, past the hut and the kites.
    id: 'islet-round',
    width: 2.4,
    bank: 0.55,
    nodes: [
      [-159.2, 1.8, HIGH - 0.02],
      [-170, 5.4, HIGH],
      [-182, 3.6, HIGH],
      [-190.6, -6, HIGH],
      [-191, -20, HIGH],
      [-184.6, -33, HIGH],
      [-173, -40, HIGH],
      [-162, -34, HIGH],
      [-155.4, -21, HIGH],
      [-155.6, -7, HIGH],
      [-159.2, 1.8, HIGH - 0.02],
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
