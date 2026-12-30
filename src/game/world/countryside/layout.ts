import type { Bounds } from '../../physics/CollisionWorld';
import { area, EDGE, MARKET, MEADOW, ROAD } from '../neighborhood/layout';
import type { Rise } from '../terrain/Landscape';
import type { Way } from '../terrain/Way';
import type { Canal } from '../water/waterSheet';
import { HALL_YARD } from './civicLayout';
import { DOG_YARD_WAYS } from './dogYardLayout';
import {
  EAST_CANAL,
  EAST_END,
  EAST_FIELDS,
  EAST_RISES,
  EAST_WAYS,
  LAKE,
  PAGODA,
} from './eastLayout';
import { GROVE, GROVE_RISES, GROVE_WATER, GROVE_WAYS } from './groveLayout';
import { ISLET_RISES, ISLET_WAYS } from './isletLayout';
import { WHARF_WAYS } from './riverLayout';
import { RICELESS, SALT_WAYS } from './coastFields';
import { SOUTH_EDGE, SOUTH_FIELDS, SOUTH_WATER, SOUTH_WAYS } from './southLayout';

/**
 * The fields north of the hamlet, and the way round them: about 600 m with the dike road, by
 * bicycle a good minute and a half. North is up.
 *
 *    x = -80   -71               -20        0          56 60       88    102  113
 *      ~  | to the egrets: see `groveLayout.ts`          | |                    |c
 *      ~  +-ramp--.___  brick kiln                     | |                    |a
 *      ~  |           '--.____.-----------+---.____.==bridge==.__  pasture   |n
 *      ~  d                               |            | |        '--.       |a
 *   r  ~  y                               | middle     | |            |      |l
 *   i  ~  k                       mound   | path       | |   xóm Đồng |      |
 *   v  ~  e                      (banyan) |            | |            |      | (east:
 *   e  ~  '-ramp.                         |            | |            |      | see
 *   r  ~  |      '--.                     |            |_|            |      | `eastLayout`)
 *      ~  +--meadow--+ \ +----hamlet----gap---+     +----market----+  |      |
 *      ~  |          |  ||                    |     |              |  |      |
 *      =============================== dike road ==============================
 *
 * The paddies can be waded into, and are a bad way to get anywhere; the bunds between them are
 * dry, and a good one on foot.
 */

/** The river, a canal in the north and one in the east. Only in the north-west does it go on. */
export const COUNTRY = { west: -80, east: EAST_END, north: -172 } as const;
/** Up to here reach the fields between the river and the canal; beyond lies the eastern land. */
const FIELDS_EAST = EAST_CANAL.west;
/** How far the canals along the edges reach beyond them. */
export const CANAL = 3;

/** The canal across the fields that the bamboo bridge leads over. */
export const CROSS_CANAL = { west: 56, east: 60, south: -45 } as const;
/** The bridge: the middle of its deck, and how long, wide and high it is. */
export const BRIDGE = { x: 58, z: -134, length: 7.4, width: 1.9, top: 1 } as const;

/** The gap in the hamlet's back fence, by which the middle path sets out. */
export const BACK_GAP = { x: 0, half: 1.5 } as const;
/** Where the way round leaves the dike road and comes back to it. */
export const LOOP_WEST = -33;
export const LOOP_EAST = 101;

const TRACK = { width: 3.4, bank: 0.55 } as const;
/** Height of a track above the fields. */
const HIGH = 0.25;

export const COUNTRY_WAYS: readonly Way[] = [
  {
    // From the dike road up onto the river's dyke, down again, past the kiln and to the bridge.
    id: 'west',
    ...TRACK,
    nodes: [
      [LOOP_WEST, ROAD.north + 0.4, 0],
      [LOOP_WEST, -6, HIGH],
      [-31.6, -20, HIGH],
      [-34.4, -34, HIGH],
      [-36.4, -48, HIGH],
      [-45, -58, HIGH],
      [-56.5, -63, 0.35],
      [-66.5, -70.5, 1.9],
      [-70.5, -83, 3.1],
      [-70, -99, 3.1],
      [-71.8, -116, 3.1],
      [-70.4, -133, 3.3],
      [-65, -147, 3.2],
      [-54, -155.6, 1.5],
      [-42, -156.6, HIGH],
      [-31, -151.6, HIGH],
      [-19, -148.4, HIGH],
      [-7, -151.4, HIGH],
      [6, -150.4, HIGH],
      [20, -142.6, HIGH],
      [34, -137, HIGH],
      [46, -134.4, 0.3],
      [BRIDGE.x - BRIDGE.length / 2 + 0.1, BRIDGE.z, BRIDGE.top - 0.04],
    ],
  },
  {
    // From the bridge round the pasture, past xóm Đồng and back to the dike road.
    id: 'east',
    ...TRACK,
    nodes: [
      [BRIDGE.x + BRIDGE.length / 2 - 0.1, BRIDGE.z, BRIDGE.top - 0.04],
      [71, -133, 0.3],
      [84, -129, HIGH],
      [95, -119, HIGH],
      [100, -106, HIGH],
      [102, -92, HIGH],
      [103, -78, HIGH],
      [101.6, -62, HIGH],
      [98.4, -48, HIGH],
      [97.4, -34, HIGH],
      [99.4, -18, HIGH],
      [LOOP_EAST, -6, HIGH],
      [LOOP_EAST, ROAD.north + 0.4, 0],
    ],
  },
  {
    // From the hamlet's back lane past the lonely banyan to the loop.
    id: 'middle',
    width: 2.4,
    bank: 0.55,
    nodes: [
      [BACK_GAP.x, EDGE.north + 0.9, 0],
      [0.2, -53, HIGH],
      [3.4, -67, HIGH],
      [1.2, -82, HIGH],
      [-1.6, -96, HIGH],
      [3.4, -111, HIGH],
      [8.6, -126, HIGH],
      [7.4, -139, HIGH],
      // Ends under the surface of the loop.
      [5.4, -150, HIGH - 0.06],
    ],
  },
  ...EAST_WAYS,
  ...ISLET_WAYS,
  ...WHARF_WAYS,
  ...SOUTH_WAYS,
  ...SALT_WAYS,
  ...GROVE_WAYS,
  ...DOG_YARD_WAYS,
];

/** The mound in the middle of the fields, with the old banyan and its shrine. */
export const MOUND = { x: -10.6, z: -97, height: 1.1 } as const;
/** The dry ground of xóm Đồng, between the pasture and the market's back. */
export const FARMS: Bounds = area(76, -101, 112, -64);
/** The ground of the kiln, north of the way. */
export const KILN_YARD: Bounds = area(-36, -171, -8, -154);
/** Vegetables grow on both sides of the way round, just off the dike road: all of `west-lane`. */
export const GARDEN: Bounds = area(-41.2, -47, -23.9, 1.4);
/** Where the buffaloes graze. */
export const PASTURE: Bounds = area(64, -125, 94, -103);

const FARM_HEIGHT = 0.2;
const square = (id: string, bounds: Bounds, height: number): Rise => ({
  id,
  shape: 'square',
  x: (bounds.minX + bounds.maxX) / 2,
  z: (bounds.minZ + bounds.maxZ) / 2,
  halfX: (bounds.maxX - bounds.minX) / 2,
  halfZ: (bounds.maxZ - bounds.minZ) / 2,
  height,
  run: 0.6,
});

export const COUNTRY_RISES: readonly Rise[] = [
  {
    id: 'mound',
    shape: 'round',
    x: MOUND.x,
    z: MOUND.z,
    halfX: 9,
    halfZ: 8,
    height: MOUND.height,
    run: 3.4,
  },
  square('farms', FARMS, FARM_HEIGHT),
  square('kiln', KILN_YARD, FARM_HEIGHT),
  ...EAST_RISES,
  ...ISLET_RISES,
  ...GROVE_RISES,
];

/**
 * A corner of the paddy behind the hamlet that is still to be planted, by whoever likes to; and
 * the part of the paddy round it, up to the middle path, that is left open for them.
 */
export const PLANTING_PLOT: Bounds = area(7.4, -60.8, 12.4, -57);
export const PLANTING_CLEARING: Bounds = area(3.6, -61.6, 13, -56.2);
/** And closer to the path a corner that is the player's own. */
export const OWN_PADDY_CLEARING: Bounds = area(4.3, -55.6, 11.4, -51);

/** The fields, cut into plots. Each is drawn by itself, so that what is far off is left out. */
export const COUNTRY_FIELDS: readonly (Bounds & {
  readonly id: string;
  readonly rows: 'x' | 'z';
})[] = [
  // Between the meadow and the hamlet, and behind the village hall.
  { id: 'west-lane', ...area(-41.2, EDGE.north - 1.6, -23.9, 2.6), rows: 'x' },
  { id: 'gardens', ...area(23, EDGE.north - 1.6, 41, HALL_YARD.minZ), rows: 'x' },
  // North of the hamlet, from the dyke to the canal.
  { id: 'north-west', ...area(-60, -110, -24, EDGE.north - 1.6), rows: 'x' },
  { id: 'north-middle', ...area(-24, -110, 18, EDGE.north - 2), rows: 'z' },
  { id: 'north-east', ...area(18, -110, 55.4, EDGE.north - 1.6), rows: 'x' },
  { id: 'kiln-west', ...area(-60, -171.4, -24, -110), rows: 'z' },
  { id: 'kiln-middle', ...area(-24, -171.4, 18, -110), rows: 'x' },
  { id: 'kiln-east', ...area(18, -171.4, 55.4, -110), rows: 'z' },
  // Beyond the canal, and east of the market.
  { id: 'bridge-east', ...area(60.8, -171.4, FIELDS_EAST - 0.6, -103), rows: 'x' },
  { id: 'behind-market', ...area(60.8, -103, FIELDS_EAST - 0.6, MARKET.north - 1.2), rows: 'z' },
  { id: 'market-east', ...area(MARKET.east + 0.9, -39, FIELDS_EAST - 0.6, 2.6), rows: 'x' },
  ...EAST_FIELDS,
  ...SOUTH_FIELDS,
];

/** No paddy lies here: the garden, farms, the kiln's yard, the pasture, the mound and the foot of the dyke. */
export const COUNTRY_CLEARINGS: readonly Bounds[] = [
  GARDEN,
  FARMS,
  KILN_YARD,
  PASTURE,
  area(MOUND.x - 9, MOUND.z - 8, MOUND.x + 9, MOUND.z + 8),
  PAGODA,
  LAKE,
  // Close to the sea there is salt, sand and wind, but no rice.
  ...RICELESS,
];

/**
 * Water in the fields and along their edges. All of it runs north into the long canal, or south into
 * the other one, and with them down to the river in the west.
 */
export const COUNTRY_WATER: readonly Canal[] = [
  {
    ...area(CROSS_CANAL.west, COUNTRY.north, CROSS_CANAL.east, CROSS_CANAL.south),
    current: -0.5,
  },
  {
    ...area(COUNTRY.west, COUNTRY.north - CANAL, COUNTRY.east + CANAL, COUNTRY.north),
    current: -0.62,
  },
  {
    ...area(COUNTRY.east, COUNTRY.north, COUNTRY.east + CANAL, ROAD.north - 0.6),
    current: -0.45,
  },
  {
    ...area(EAST_CANAL.west, COUNTRY.north, EAST_CANAL.east, ROAD.north - 0.6),
    current: -0.5,
  },
  ...SOUTH_WATER,
  ...GROVE_WATER,
];

/** Up to where the outermost canals reach; the paddies beyond them are out of reach. */
export const COUNTRY_EDGE: Bounds = {
  minX: MEADOW.west,
  maxX: COUNTRY.east + CANAL,
  minZ: COUNTRY.north - CANAL,
  maxZ: SOUTH_EDGE,
};
/** And in the north-west, beyond the wood of the egrets. */
export const GROVE_EDGE: Bounds = {
  minX: GROVE.minX,
  maxX: GROVE.maxX + CANAL,
  minZ: GROVE.minZ - CANAL,
  maxZ: GROVE.maxZ,
};
