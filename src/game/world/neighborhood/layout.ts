import type { SpawnPoint } from '../../entities/Player/PlayerController';
import type { Bounds } from '../../physics/CollisionWorld';

/**
 * Xóm Nhỏ from above: a hamlet behind its bamboo hedge, among the rice paddies. North is -Z; the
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
 *             |        |  compound A     |    |             |       :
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

/** On the dike road in front of the village gate, looking in. */
export const NEIGHBORHOOD_SPAWN: SpawnPoint = { x: 0, y: 0, z: 5.5, yaw: 0 };

/**
 * Everything is fenced in, so nobody should get here. Whoever does is brought back to the spawn.
 */
export const NEIGHBORHOOD_BOUNDS: Bounds = { minX: -23.5, maxX: 23.5, minZ: -47.5, maxZ: 13.5 };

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
