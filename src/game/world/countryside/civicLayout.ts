import type { Bounds } from '../../physics/CollisionWorld';
import { area, MARKET, ROADSIDE_FENCE } from '../neighborhood/layout';

/**
 * What a village has in common, along the dike road: the village hall between the hamlet and the
 * market, and the school beyond the eastern canal, in front of the pagoda.
 *
 *      x = 25      33      41            118        133          153
 *          |    +------+    |             | +-------------+       |
 *          |    | hall |    |             | | classrooms  | +--+  |
 *          |    +porch-+    |             | +--veranda----+ |  |  |  <- z = -16
 *          |  net   flag    |             | tree  flag     |  |  |
 *          +----gate--------+             +-------gate-----+--+--+
 *     ============================ dike road ============================
 */

/**
 * The yard of the village hall, from the road to behind the hall. West of it is the passage to the
 * lane of the friends; see `friendsLaneLayout.ts`.
 */
export const HALL_YARD: Bounds = area(24.65, -24, MARKET.west - 1, ROADSIDE_FENCE);
export const HALL = { x: 32.6, z: -16.6 } as const;
/** The gap in the fence along the road, and half its width. */
export const HALL_GATE = { x: 32.6, half: 2.2 } as const;
/** The part of the yard that is laid with brick. */
export const HALL_PAVING: Bounds = area(25.6, -10, 39.6, 1.6);

/** The ground of the school, from the canal to the way by the lake. */
export const SCHOOL: Bounds = area(117.8, -25.6, 153.2, ROADSIDE_FENCE);
/** The long row of classrooms along the back of the yard, and the short one along its east side. */
/** One can go into the one in the middle. */
export const CLASSROOMS = { x: 132.4, z: -20.4, rooms: 5, open: 2 } as const;
export const CLASSROOM_WING = { x: 149.4, z: -7.2, rooms: 2 } as const;
export const SCHOOL_GATE = { x: 133, half: 2.2 } as const;
export const SCHOOL_PAVING: Bounds = area(120, -15.6, 144.9, 1.6);
export const SCHOOL_DRUM = { x: 141.6, z: -13.6 } as const;
