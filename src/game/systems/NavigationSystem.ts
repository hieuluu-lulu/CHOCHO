import { linkWaypoints, NavGraph, type Waypoint } from '../navigation/NavGraph';
import type { Route } from '../navigation/Route';
import type { Spot } from '../navigation/Spot';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';

export interface NavigationOptions {
  /** Size of the largest walker. Everyone is routed as if this big, so every route fits everyone. */
  readonly radius: number;
  readonly height: number;
  /** Ledges up to this height are no obstacle. */
  readonly stepHeight: number;
  /** Walkers never leave this area. */
  readonly area: Bounds;
  /** Waypoints further apart than this are not linked directly. */
  readonly maxLinkLength: number;
}

/** Room kept between a walker and the walls on a planned route. */
const CLEARANCE = 0.06;
/** A route keeps its first waypoint unless another one is shorter by more than this. */
const STICKINESS = 0.75;
const SPOT_ATTEMPTS = 8;
/** Weight of the way to a retreat against the distance it puts between walker and threat. */
const RETREAT_EFFORT = 0.4;
/** A retreat whose first leg leads towards the threat is as bad as one this much closer to it. */
const RETREAT_TOWARDS_THREAT = 10;
/** A retreat has to be worth running to. */
const RETREAT_MIN_DISTANCE = 1.5;
/**
 * Somebody who presses against a wall stands where no walker fits. A walker comes up to them as far
 * as it can, from a spot no farther off than `reach` with nothing in between, not even for a `line`
 * so wide; and that counts if it ends within `near` of them.
 */
const APPROACH = { reach: 8, line: 0.05, near: 0.9, halvings: 6 } as const;
/** A walker this close to a waypoint is on it, and its next stretch is the one after. */
const ON_WAYPOINT = 0.3;

/**
 * Finds ways around solid geometry: straight where nothing is in between, otherwise along
 * hand-placed waypoints. Shared by all walkers; queries do not allocate.
 */
export class NavigationSystem {
  readonly graph: NavGraph;
  readonly area: Bounds;
  readonly #world: CollisionWorld;
  readonly #radius: number;
  readonly #minY: number;
  readonly #maxY: number;
  /** Per waypoint: length of the shortest way there from where the last search started. */
  readonly #distances: Float64Array;
  /** Per waypoint: the waypoint before it on that way; -1 if it is walked to directly. */
  readonly #previous: Int16Array;
  /** Waypoints of one way, the last one first. */
  readonly #chain: Int16Array;

  constructor(world: CollisionWorld, waypoints: readonly Waypoint[], options: NavigationOptions) {
    this.#world = world;
    this.#radius = options.radius + CLEARANCE;
    this.#minY = options.stepHeight;
    this.#maxY = options.height;
    this.area = options.area;
    const links = linkWaypoints(waypoints, options.maxLinkLength, (from, to) =>
      this.canWalk(from.x, from.z, to.x, to.z),
    );
    this.graph = new NavGraph(waypoints, links);
    this.#distances = new Float64Array(waypoints.length);
    this.#previous = new Int16Array(waypoints.length);
    this.#chain = new Int16Array(waypoints.length);
  }

  /** Whether a walker fits at a spot inside the area. */
  isFree(x: number, z: number): boolean {
    return (
      this.#isInArea(x, z) && this.#world.isCircleFree(x, z, this.#radius, this.#minY, this.#maxY)
    );
  }

  /** Whether a walker can go straight from one spot to another. */
  canWalk(fromX: number, fromZ: number, toX: number, toZ: number): boolean {
    return (
      this.#isInArea(toX, toZ) &&
      this.#world.isSegmentClear(fromX, fromZ, toX, toZ, this.#radius, this.#minY, this.#maxY)
    );
  }

  /**
   * Plans the shortest way from a spot to a goal into `route`. A goal that cannot be reached gives
   * a route that ends at the closest waypoint, with `reachesGoal` false; or, for whoever wants to
   * get `close`, right before the goal, if there is a way to there.
   *
   * `preferred` is the waypoint of the previous plan, which wins against slightly shorter ways so
   * that a walker does not dither between two of them. `avoid` is a waypoint it failed to get to;
   * the route does not pass it.
   */
  plan(
    route: Route,
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    preferred = -1,
    avoid = -1,
    close = false,
  ): void {
    route.clear();
    const { minX, maxX, minZ, maxZ } = this.area;
    const goalX = Math.min(Math.max(toX, minX), maxX);
    const goalZ = Math.min(Math.max(toZ, minZ), maxZ);
    if (this.canWalk(fromX, fromZ, goalX, goalZ)) {
      route.add(goalX, goalZ);
      route.reachesGoal = true;
      return;
    }

    const { waypoints } = this.graph;
    this.#searchFrom(fromX, fromZ, preferred, avoid);

    // The waypoint from which the goal is walked to on the shortest way overall.
    let end = -1;
    let shortest = Infinity;
    // Failing that, the one that gets closest to the goal.
    let closest = -1;
    let closestGap = Infinity;
    for (let index = 0; index < waypoints.length; index += 1) {
      const waypoint = waypoints[index];
      const distance = this.#distances[index] ?? Infinity;
      if (!waypoint || distance === Infinity) continue;
      const gap = Math.hypot(goalX - waypoint.x, goalZ - waypoint.z);
      if (gap < closestGap) {
        closest = index;
        closestGap = gap;
      }
      if (distance + gap >= shortest) continue;
      if (!this.canWalk(waypoint.x, waypoint.z, goalX, goalZ)) continue;
      end = index;
      shortest = distance + gap;
    }
    if (end < 0) {
      if (!close || !this.#planApproach(route, fromX, fromZ, goalX, goalZ))
        this.#follow(route, closest);
      return;
    }
    route.reachesGoal = true;
    this.#follow(route, end);
    route.add(goalX, goalZ);
  }

  /** Picks a free spot within `radius` of a center. Returns false if none turned up. */
  pickSpotNear(
    centerX: number,
    centerZ: number,
    radius: number,
    random: () => number,
    out: Spot,
  ): boolean {
    for (let attempt = 0; attempt < SPOT_ATTEMPTS; attempt += 1) {
      const angle = random() * Math.PI * 2;
      const reach = radius * Math.sqrt(random());
      const x = centerX + Math.cos(angle) * reach;
      const z = centerZ + Math.sin(angle) * reach;
      if (!this.isFree(x, z)) continue;
      out.x = x;
      out.z = z;
      return true;
    }
    return false;
  }

  /**
   * Picks the waypoint to run to in order to get away from a threat: far from it, not too long a
   * way, and not one that starts by running towards it. Only waypoints within `leash` of `home`
   * qualify. Returns false if there is nowhere to go.
   */
  pickRetreat(
    fromX: number,
    fromZ: number,
    threatX: number,
    threatZ: number,
    homeX: number,
    homeZ: number,
    leash: number,
    out: Spot,
  ): boolean {
    const { waypoints } = this.graph;
    this.#searchFrom(fromX, fromZ, -1, -1);
    const threatDistance = Math.max(Math.hypot(threatX - fromX, threatZ - fromZ), 1e-6);
    let best = -1;
    let bestScore = -Infinity;

    for (let index = 0; index < waypoints.length; index += 1) {
      const waypoint = waypoints[index];
      const effort = this.#distances[index] ?? Infinity;
      if (!waypoint || effort === Infinity) continue;
      if (Math.hypot(waypoint.x - homeX, waypoint.z - homeZ) > leash) continue;
      if (Math.hypot(waypoint.x - fromX, waypoint.z - fromZ) < RETREAT_MIN_DISTANCE) continue;

      // Direction of the first stretch; when standing on its start, of the one after.
      const count = this.#trace(index);
      let first = waypoints[this.#chain[count - 1] ?? -1];
      if (count > 1 && first && Math.hypot(first.x - fromX, first.z - fromZ) < ON_WAYPOINT)
        first = waypoints[this.#chain[count - 2] ?? -1];
      if (!first) continue;
      const legX = first.x - fromX;
      const legZ = first.z - fromZ;
      const towards =
        (legX * (threatX - fromX) + legZ * (threatZ - fromZ)) /
        (Math.max(Math.hypot(legX, legZ), 1e-6) * threatDistance);

      const gain = Math.hypot(waypoint.x - threatX, waypoint.z - threatZ);
      const score =
        gain - RETREAT_EFFORT * effort - RETREAT_TOWARDS_THREAT * Math.max(towards - 0.3, 0);
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
    }

    const spot = waypoints[best];
    if (!spot) return false;
    out.x = spot.x;
    out.z = spot.z;
    return true;
  }

  /** The shortest way to right before a goal where no walker fits. Returns false if none is near. */
  #planApproach(route: Route, fromX: number, fromZ: number, goalX: number, goalZ: number): boolean {
    const { waypoints } = this.graph;
    let [end, shortest] = [-1, Infinity];
    // From where the walker stands, and from every waypoint that it gets to.
    let last = this.#walkable(fromX, fromZ, goalX, goalZ);
    if (last >= 0) shortest = Math.hypot(goalX - fromX, goalZ - fromZ) * last;
    for (let index = 0; index < waypoints.length; index += 1) {
      const waypoint = waypoints[index];
      const distance = this.#distances[index] ?? Infinity;
      if (!waypoint || distance >= shortest) continue;
      const share = this.#walkable(waypoint.x, waypoint.z, goalX, goalZ);
      if (share < 0) continue;
      const length = distance + Math.hypot(goalX - waypoint.x, goalZ - waypoint.z) * share;
      if (length >= shortest) continue;
      [end, shortest, last] = [index, length, share];
    }
    if (last < 0) return false;
    this.#follow(route, end);
    const { x, z } = waypoints[end] ?? { x: fromX, z: fromZ };
    route.add(x + (goalX - x) * last, z + (goalZ - z) * last);
    return true;
  }

  /**
   * How much of the straight way to a goal where no walker fits can be walked, from 0 to 1; -1 if
   * something stands in between, or if that does not get close to it.
   */
  #walkable(fromX: number, fromZ: number, goalX: number, goalZ: number): number {
    const [dx, dz] = [goalX - fromX, goalZ - fromZ];
    const gap = Math.hypot(dx, dz);
    const { reach, line, near, halvings } = APPROACH;
    if (gap > reach) return -1;
    if (!this.#world.isSegmentClear(fromX, fromZ, goalX, goalZ, line, this.#minY, this.#maxY))
      return -1;
    let [share, beyond] = [0, 1];
    for (let step = 0; step < halvings; step += 1) {
      const middle = (share + beyond) / 2;
      if (this.canWalk(fromX, fromZ, fromX + dx * middle, fromZ + dz * middle)) share = middle;
      else beyond = middle;
    }
    return gap * (1 - share) <= near ? share : -1;
  }

  /** The way to a waypoint, as the last search has found it. */
  #follow(route: Route, end: number): void {
    const count = this.#trace(end);
    route.firstWaypoint = this.#chain[count - 1] ?? -1;
    for (let i = count - 1; i >= 0; i -= 1) {
      const spot = this.graph.waypoints[this.#chain[i] ?? -1];
      if (spot) route.add(spot.x, spot.z);
    }
  }

  #isInArea(x: number, z: number): boolean {
    const { minX, maxX, minZ, maxZ } = this.area;
    return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  }

  /**
   * Works out the shortest way from a spot to every waypoint. The waypoints that can be walked to
   * directly are where the ways start; if there is none, the nearest one is taken on trust, and
   * collisions will slide the walker towards it.
   */
  #searchFrom(fromX: number, fromZ: number, preferred: number, avoid: number): void {
    const distances = this.#distances;
    let nearest = -1;
    let nearestDistance = Infinity;
    let any = false;
    const { waypoints } = this.graph;
    for (let index = 0; index < waypoints.length; index += 1) {
      const waypoint = waypoints[index];
      if (!waypoint) continue;
      const distance = Math.hypot(waypoint.x - fromX, waypoint.z - fromZ);
      const walkable = index !== avoid && this.canWalk(fromX, fromZ, waypoint.x, waypoint.z);
      distances[index] = walkable ? distance : Infinity;
      any ||= walkable;
      if (index !== avoid && distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    }
    if (!any && nearest >= 0) distances[nearest] = nearestDistance;

    const favoured = distances[preferred] ?? Infinity;
    if (favoured < Infinity) distances[preferred] = Math.max(favoured - STICKINESS, 0);
    this.graph.spread(distances, this.#previous, avoid);
  }

  /** Lists the waypoints on the way to one of them into `#chain`, backwards. Returns how many. */
  #trace(end: number): number {
    let count = 0;
    let waypoint = end;
    while (waypoint >= 0 && count < this.#chain.length) {
      this.#chain[count] = waypoint;
      count += 1;
      waypoint = this.#previous[waypoint] ?? -1;
    }
    return count;
  }
}
