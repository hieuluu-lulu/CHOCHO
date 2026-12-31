import type { Bounds } from '../../physics/CollisionWorld';
import { area, CROSS, EDGE, FENCE, ROAD, VERGE } from '../neighborhood/layout';
import { HALL_YARD } from './civicLayout';

/**
 * Ngõ Mới: a lane along the east side of the hamlet, where the friends of the player have a house
 * each. One gets there through a gap in the fence at the end of the cross lane, or straight from
 * the dike road between that fence and the yard of the village hall. No dog comes over the
 * threshold in the gap, and none follows onto the road.
 *
 *      x = 22     25.5         41      51
 *        :  green  |                    |
 *        :  tree   +-----------+--------+  z = -84
 *        :         |  seventh  |  its   |
 *        :  lane   |  house    |  yard  = gate
 *   paddies        +-----------+--------+  paddies,
 *        :         |          ...       |  in the south
 *        :         +-----------+--------+  the orchard
 *   back :         |  first    |  its   |  of the market
 *   lane :         |  house    |  yard  =
 *        :         +-----------+--------+  z = -24.6
 *  cross =gap=                       |
 *   lane :  pas-  |  village hall    |
 *        :  sage  |                  |
 *   ============ dike road ============
 */
export const FRIEND_LOTS = {
  count: 7,
  /** The edge of the lane, on which all of them have their fence. */
  front: 25.5,
  /** The side of the first of them, and how wide each is, and how deep with the yard behind. */
  south: -24.6,
  width: 8.5,
  depth: 25.9,
} as const;

const { count, front, south, width, depth } = FRIEND_LOTS;
/** The side of the last of them, and the end of the green beyond it. */
const NORTH = south - count * width;
export const FRIENDS_GREEN: Bounds = area(EDGE.east + FENCE, NORTH, front + 5, NORTH - 4.2);
/** What the paddies leave to it. */
export const FRIENDS_GROUNDS: Bounds = area(22.1, FRIENDS_GREEN.minZ, 42.2, HALL_YARD.minZ);
/** And behind the houses: a yard for each, and the path along the gates of those. */
export const FRIENDS_YARDS: Bounds = area(42.2, NORTH - 0.9, front + depth + 0.9, south);

/** The gap in the hamlet's fence, and the stone across it. */
export const LANE_GAP = { z: (CROSS.south + CROSS.north) / 2, half: 1.4 } as const;

/** The middle of the lane, and of the passage from the road. */
const WEST = EDGE.east + FENCE + VERGE;
const EAST = front - VERGE;
const PASSAGE_EAST = HALL_YARD.minX - VERGE - FENCE / 2;
export const FRIENDS_LANE = {
  x: (WEST + EAST) / 2,
  north: NORTH + 0.6,
  passage: (WEST + PASSAGE_EAST) / 2,
} as const;

/** Behind the fence of the village hall the passage widens into the lane. */
const WIDENS = HALL_YARD.minZ + 0.5;

/** Trodden earth: through the gap, up the lane, and down to the road. */
export const FRIENDS_EARTH: readonly Bounds[] = [
  area(EDGE.east - VERGE, LANE_GAP.z - 1.2, WEST, LANE_GAP.z + 1.2),
  area(WEST, NORTH, EAST, WIDENS),
  area(WEST, WIDENS, PASSAGE_EAST, ROAD.north),
];
