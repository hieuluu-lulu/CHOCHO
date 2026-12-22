/** A spot that dogs can stand on and route through. */
export interface Waypoint {
  readonly id: string;
  readonly x: number;
  readonly z: number;
}

/** Two waypoints, by index, with a straight walkable line between them. */
export type Link = readonly [from: number, to: number];

/** Waypoints and the links between them, with the search for the shortest way through them. */
export class NavGraph {
  readonly waypoints: readonly Waypoint[];
  readonly links: readonly Link[];
  /** Per waypoint: the waypoints it is linked to, and how far away each is. */
  readonly #neighbours: number[][];
  readonly #lengths: number[][];
  readonly #settled: Uint8Array;

  constructor(waypoints: readonly Waypoint[], links: readonly Link[]) {
    const ids = new Set(waypoints.map(({ id }) => id));
    if (ids.size !== waypoints.length) throw new Error('Waypoint ids must be unique');

    this.waypoints = waypoints;
    this.links = links;
    this.#neighbours = waypoints.map(() => []);
    this.#lengths = waypoints.map(() => []);
    this.#settled = new Uint8Array(waypoints.length);
    for (const [from, to] of links) {
      const a = waypoints[from];
      const b = waypoints[to];
      if (!a || !b || from === to) throw new Error(`Bad link ${String(from)}-${String(to)}`);
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      this.#neighbours[from]?.push(to);
      this.#lengths[from]?.push(length);
      this.#neighbours[to]?.push(from);
      this.#lengths[to]?.push(length);
    }
  }

  get size(): number {
    return this.waypoints.length;
  }

  /**
   * Finds the shortest way to every waypoint (Dijkstra). On entry `distances` says how far each
   * waypoint is from the start without using a link, Infinity where it cannot be got to like
   * that. On return it holds the shortest distance by any route, and `previous` the waypoint each
   * one is best reached from: -1 for those reached without a link and for those out of reach.
   * The waypoint `avoid` is left out as if it were not there.
   */
  spread(distances: Float64Array, previous: Int16Array, avoid = -1): void {
    const size = this.size;
    const settled = this.#settled.fill(0);
    previous.fill(-1);
    if (avoid >= 0) settled[avoid] = 1;

    for (let round = 0; round < size; round += 1) {
      let nearest = -1;
      let nearestDistance = Infinity;
      for (let index = 0; index < size; index += 1) {
        const distance = distances[index] ?? Infinity;
        if (settled[index] === 0 && distance < nearestDistance) {
          nearest = index;
          nearestDistance = distance;
        }
      }
      if (nearest < 0) return;
      settled[nearest] = 1;

      const neighbours = this.#neighbours[nearest] ?? [];
      const lengths = this.#lengths[nearest] ?? [];
      for (let i = 0; i < neighbours.length; i += 1) {
        const neighbour = neighbours[i] ?? -1;
        const distance = nearestDistance + (lengths[i] ?? Infinity);
        if (settled[neighbour] === 0 && distance < (distances[neighbour] ?? Infinity)) {
          distances[neighbour] = distance;
          previous[neighbour] = nearest;
        }
      }
    }
  }
}

/**
 * Links every pair of waypoints that lie at most `maxLength` apart and between which `canWalk`
 * holds. Placing waypoints by hand and deriving the links keeps both in step with the walls.
 */
export function linkWaypoints(
  waypoints: readonly Waypoint[],
  maxLength: number,
  canWalk: (from: Waypoint, to: Waypoint) => boolean,
): Link[] {
  const links: Link[] = [];
  waypoints.forEach((from, i) => {
    for (let j = i + 1; j < waypoints.length; j += 1) {
      const to = waypoints[j];
      if (!to || Math.hypot(to.x - from.x, to.z - from.z) > maxLength) continue;
      if (canWalk(from, to)) links.push([i, j]);
    }
  });
  return links;
}
