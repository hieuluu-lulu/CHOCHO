import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import type { Waypoint } from './NavGraph';
import type { Spot } from './Spot';

export interface SpreadOptions {
  /** Begins the ids of the waypoints. */
  readonly name: string;
  readonly bounds: Bounds;
  /** Distance between two of them. */
  readonly pitch: number;
  /** Where whoever uses them lives: only what can be walked to from there is kept. */
  readonly home: Spot;
  readonly maxLinkLength: number;
  /** Size of the walker, and the ledges that do not stop it. */
  readonly radius: number;
  readonly height: number;
  readonly stepHeight: number;
}

/** Room the navigation keeps between a walker and a wall; a waypoint needs a little more. */
const CLEARANCE = 0.06;
const WAYPOINT_ROOM = 0.3;

/**
 * Waypoints for open ground: a grid, less every spot where something stands and every spot that
 * cannot be walked to from home. Lanes need waypoints at their corners; open ground needs them
 * everywhere.
 */
export function spreadWaypoints(world: CollisionWorld, options: SpreadOptions): Waypoint[] {
  const { name, bounds, pitch, home, maxLinkLength, radius, height, stepHeight } = options;
  const { minX, maxX, minZ, maxZ } = bounds;
  const columns = Math.round((maxX - minX) / pitch);
  const rows = Math.round((maxZ - minZ) / pitch);
  const candidates: Waypoint[] = [];
  for (let column = 0; column <= columns; column += 1) {
    for (let row = 0; row <= rows; row += 1) {
      const x = minX + (column / columns) * (maxX - minX);
      const z = minZ + (row / rows) * (maxZ - minZ);
      // With room to spare: a waypoint in a tight corner is one a dog gets stuck at.
      if (!world.isCircleFree(x, z, radius + WAYPOINT_ROOM, stepHeight, height)) continue;
      candidates.push({ id: `${name}-${String(column)}-${String(row)}`, x, z });
    }
  }
  // Spread from the first ones a walker at home can walk to, along what the graph will link.
  const walks = (from: Spot, to: Waypoint): boolean =>
    Math.hypot(to.x - from.x, to.z - from.z) <= maxLinkLength &&
    world.isSegmentClear(from.x, from.z, to.x, to.z, radius + CLEARANCE, stepHeight, height);
  const reached = new Set(candidates.filter((waypoint) => walks(home, waypoint)));
  for (const from of reached) {
    for (const to of candidates) if (!reached.has(to) && walks(from, to)) reached.add(to);
  }
  return candidates.filter((waypoint) => reached.has(waypoint));
}
