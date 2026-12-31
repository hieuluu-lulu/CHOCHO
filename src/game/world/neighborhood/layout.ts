import type { SpawnPoint } from '../../entities/Player/PlayerController';
import type { Bounds } from '../../physics/CollisionWorld';

/**
 * Xóm Quẹo from above: a hamlet behind its bamboo hedge, among the rice paddies. North is -Z; the
 * village gate stands at the origin, on the south side, on the dike road.
 *
 *          x = -22     -18.5          -2.5  2.5           18.5      22
 *   z = -46   +bamboo-----------+--paddy view--+-----------bamboo--+
 *             |                    back lane                        |
 *   z = -42.5 |   +--------+--+----------+    +  +--------------+   |
 *             | w | garden |p | house H  | m  |    compound K   | e : p
 *             | e |        |a |          | a  +-----------------+ a : a
 *             | s +-footpath-+ village   | i  |  path by the pond s : d
 *             | t | house F| yard: banyan| n  +---------+-------+ t : d
 *             |   |        | well, shrine|    |  pond   | areca |   : i
 *             | l |        |             | l  |         | grove | l : e
 *   z = -22   |   +--------+-------------+ a  +---------+-------+   : s
 *             |                  cross lane                         :
 *   z = -18   +--------+-----------------+ n  +-----+-------+-------+
 *             |        |  compound B     | e  |shop | yard  |       :
 *             | comp.  |  (Vàng)         |    +-----+-------+ comp. :
 *             |   C    +-----------------+    |  compound D |   E   :
 *        yard behind A |  compound A     |    |             |       :
 *   z = 0     +bamboo--+-----------------+gate+-------------+bamboo-+
 *                 tea stall          dike road
 *   z = 10    ~~~~~~~~~~~~~~~~~~~~~~ ditch ~~~~~~~~~~~~~~~~~~~~~~~~~~
 *                                rice paddies
 *
 * Two loops (west and east of the main lane) and several shortcuts: across the village yard, by
 * the footpath and the passage behind it, along the pond, through the big house's yard and out
 * beside its west gable, and over every low fence.
 */

/** Thickness of fences and low walls, and of the hedges between compounds. */
export const FENCE = 0.3;
export const HEDGE = 0.5;
/** Fences, hedges and low walls can be jumped; dogs go round. */
export const FENCE_HEIGHT = 1;
/** Depth of the bamboo hedge around the hamlet. */
export const BAMBOO = 1.4;

/**
 * In the south-west the hamlet reaches out into the garden by the dike: with the yard behind the
 * player's house as far as the hedge round that, see `HOME.back`; and with Tí's garden, for which
 * the bamboo stands farther out beside their house.
 */
export const HOME_YARD: Bounds = { minX: -28.4, maxX: -17.9, minZ: -9.62, maxZ: -1.68 };
export const TI_GARDEN: Bounds = { minX: -23.9, maxX: -20.75, minZ: -17.6, maxZ: -9.75 };

/** Inner faces of what surrounds the hamlet. */
export const EDGE = { west: -22, east: 22, north: -46, south: -0.3 } as const;
/** Half the width of the main lane, fence to fence. */
export const MAIN = 2.5;
/** The cross lane runs between these two lines. */
export const CROSS = { south: -18, north: -22 } as const;
/** South edge of the back lane; its north edge is the boundary. */
export const BACK = -42.5;
/** The side lanes run between the boundary and this distance from the middle. */
export const LANE = 18.5;
/** The dike road outside the gate, and the ditch that separates it from the paddies. */
export const ROAD = { north: 3.4, south: 8.4 } as const;
export const DITCH = { north: 10.4, south: 11.6 } as const;
/** Half the width of the opening in the bamboo hedge; the village gate stands in it. */
export const GATE_HALF_WIDTH = 2.9;
/** Strip of grass between a fence and the surface of a lane. */
export const VERGE = 0.45;

/** Yaw that turns something built with its front towards -Z to face a compass direction. */
export const FACING = {
  north: 0,
  east: -Math.PI / 2,
  south: Math.PI,
  west: Math.PI / 2,
} as const;

/**
 * Beyond the hamlet the dike road runs on between the paddies, 330 m from end to end. Its middle:
 *
 *    x = -80          -42      -22   22        42                  88
 *        ~  +----------+        +-----+         +---+----------+---+
 *        r  | football |        |     |         |                  |
 *        i  |  field   | paddy  | the | paddy   |     orchard      |
 *        v  |  & loop  |        | ham |         +------    --------+
 *        e  |  path    |        | let |         |  market square   |
 *        r  +--hedge---+        +gate-+         +------arch--------+
 *    jetty ==================== dike road ============================ ... x = 250
 *        ~~~~~~~~~~~~~~~~+--------+~~~~~~~~~~~~~~~~~~~~+--------+~~~~~
 *           paddies, down| yard of|  to a canal at     | market |
 *                        | the com-|  z = 40            |  hall  |
 *                        | munal  |
 *                        |  house |
 *
 * The road is the safe place of every part: no dog follows onto it.
 */

/**
 * How far the dike road can be followed: to the river in the west, to the dune by the sea in the
 * east; see `countryside/seaLayout.ts`. The
 * way round the fields leaves it west of the hamlet and comes back to it east of the market; see
 * `countryside/layout.ts`.
 */
export const ROAD_END = { west: -80, east: 250 } as const;
/** The market, east of the hamlet across the paddies. */
export const MARKET = { west: 42, east: 88, north: -40, south: -0.3 } as const;
/** Its new quarter across the dike road, round the market hall. */
export const MARKET_SOUTH: Bounds = { minX: 44, maxX: 86, minZ: DITCH.south, maxZ: 39.4 };
/** Its back, where the fruit trees stand. */
export const ORCHARD: Bounds = {
  minX: MARKET.west,
  maxX: MARKET.east,
  minZ: MARKET.north,
  maxZ: -20,
};
/** The walled yard of the communal house, across the dike road from the village gate. */
export const PRECINCT = { west: -39, east: -9, north: 13.4, south: 31.8 } as const;
/** The meadow by the river, west of the hamlet: the football field and the landing. */
export const MEADOW = { west: -80, east: -42, north: -40, south: -0.3 } as const;
/** Along the dike road outside the hamlet a fence stands on this line, north of the road. */
export const ROADSIDE_FENCE = ROAD.north - 0.35;

/** On the dike road in front of the village gate, looking in. */
export const NEIGHBORHOOD_SPAWN: SpawnPoint = { x: 0, y: 0, z: 5.5, yaw: 0 };

/**
 * Everything is fenced in, the fields in the north too, so nobody should get here. Whoever does is
 * brought back to the spawn.
 */
export const NEIGHBORHOOD_BOUNDS: Bounds = { minX: -302, maxX: 346, minZ: -252, maxZ: 124 };

/** Farther off than this the haze has swallowed everything, however finely the game is drawn. */
const SIGHT = 100;

/** How far the land is laid out: as far as can be seen from wherever a player can stand. */
export const LAND: Bounds = {
  minX: NEIGHBORHOOD_BOUNDS.minX - SIGHT,
  maxX: NEIGHBORHOOD_BOUNDS.maxX + SIGHT,
  minZ: NEIGHBORHOOD_BOUNDS.minZ - SIGHT,
  maxZ: NEIGHBORHOOD_BOUNDS.maxZ + SIGHT,
};
/** The far north can only be reached in the west: from there on east, the land need not go so far. */
export const EAST_LAND: Bounds = { ...LAND, minZ: -273 };

/** A fence given by the two ends of its centre line, which runs along X or along Z. */
export function run(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  thickness = FENCE,
): { x: number; z: number; sizeX: number; sizeZ: number } {
  return {
    x: (x1 + x2) / 2,
    z: (z1 + z2) / 2,
    sizeX: z1 === z2 ? Math.abs(x2 - x1) : thickness,
    sizeZ: x1 === x2 ? Math.abs(z2 - z1) : thickness,
  };
}

/** The rectangle between two corners. */
export function area(x1: number, z1: number, x2: number, z2: number): Bounds {
  return {
    minX: Math.min(x1, x2),
    maxX: Math.max(x1, x2),
    minZ: Math.min(z1, z2),
    maxZ: Math.max(z1, z2),
  };
}
