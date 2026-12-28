import { linkWaypoints, NavGraph, type Waypoint } from '../../navigation/NavGraph';
import { spreadWaypoints } from '../../navigation/spreadWaypoints';
import type { Spot } from '../../navigation/Spot';
import type { Bounds, CollisionWorld } from '../../physics/CollisionWorld';

/** Children run between the people of a market, and between beds: this is all the room they need. */
const WALKER = { radius: 0.2, height: 1.2, stepHeight: 0.4 } as const;
const PITCH = 1.5;
/** From one waypoint to the next, also across the corner of a square. */
const LINK = PITCH * 1.5;

/** How somebody who plays along gets from one place to another, round whatever is in the way. */
export class WalkPaths {
  readonly #world: CollisionWorld;
  readonly #graph: NavGraph;
  readonly #distances: Float64Array;
  readonly #previous: Int16Array;

  constructor(world: CollisionWorld, bounds: Bounds, home: Spot, name = 'hide') {
    this.#world = world;
    const { radius, height, stepHeight } = WALKER;
    const waypoints = spreadWaypoints(world, {
      ...{ name, bounds, pitch: PITCH, home, maxLinkLength: LINK },
      ...{ radius, height, stepHeight },
    });
    this.#graph = new NavGraph(
      waypoints,
      linkWaypoints(waypoints, LINK, (from, to) => this.#isClear(from, to)),
    );
    this.#distances = new Float64Array(this.#graph.size);
    this.#previous = new Int16Array(this.#graph.size);
  }

  /** The corners of the shortest way there, the goal included; straight ahead if none is known. */
  lead(from: Spot, to: Spot): Spot[] {
    if (this.#isClear(from, to)) return [to];
    const { waypoints } = this.#graph;
    waypoints.forEach((waypoint, index) => {
      this.#distances[index] = this.#reach(from, waypoint);
    });
    this.#graph.spread(this.#distances, this.#previous);
    let [last, shortest] = [-1, Infinity];
    waypoints.forEach((waypoint, index) => {
      const length = (this.#distances[index] ?? Infinity) + this.#reach(to, waypoint);
      if (length < shortest) [last, shortest] = [index, length];
    });
    const way: Spot[] = [to];
    for (let at = last; at >= 0; at = this.#previous[at] ?? -1) {
      const waypoint = waypoints[at];
      if (waypoint) way.unshift(waypoint);
    }
    return this.#straighten(from, way);
  }

  /** How far it is to a waypoint; one that cannot be walked to straight away counts for more. */
  #reach(spot: Spot, waypoint: Waypoint): number {
    const away = Math.hypot(waypoint.x - spot.x, waypoint.z - spot.z);
    if (away > LINK * 1.5) return Infinity;
    return this.#isClear(spot, waypoint) ? away : away * 4 + 3;
  }

  /** Nobody turns at a corner that they can cut. */
  #straighten(from: Spot, way: readonly Spot[]): Spot[] {
    const out: Spot[] = [];
    let [here, next] = [from, 0];
    while (next < way.length) {
      let far = next;
      for (let ahead = way.length - 1; ahead > next; ahead -= 1) {
        const spot = way[ahead];
        if (!spot || !this.#isClear(here, spot)) continue;
        far = ahead;
        break;
      }
      const corner = way[far];
      if (!corner) break;
      out.push(corner);
      [here, next] = [corner, far + 1];
    }
    return out;
  }

  #isClear(from: Spot, to: Spot): boolean {
    const { radius, height, stepHeight } = WALKER;
    return this.#world.isSegmentClear(from.x, from.z, to.x, to.z, radius, stepHeight, height);
  }
}
