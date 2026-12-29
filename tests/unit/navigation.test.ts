import { describe, expect, it } from 'vitest';
import { linkWaypoints, NavGraph, type Waypoint } from '../../src/game/navigation/NavGraph';
import { Route } from '../../src/game/navigation/Route';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { NavigationSystem } from '../../src/game/systems/NavigationSystem';
import { createRandom } from '../../src/utils/createRandom';

const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const RADIUS = 0.4;
const BODY = [0.1, 0.8] as const;

function box(
  x: number,
  z: number,
  sizeX: number,
  sizeZ: number,
  maxY = 2,
  yaw = 0,
  minY = 0,
): Solid {
  return { kind: 'box', x, z, halfX: sizeX / 2, halfZ: sizeZ / 2, yaw, minY, maxY };
}

function clear(world: CollisionWorld, from: [number, number], to: [number, number]): boolean {
  return world.isSegmentClear(from[0], from[1], to[0], to[1], RADIUS, ...BODY);
}

describe('CollisionWorld path queries', () => {
  // A wall along X from -3 to 3, 0.4 m thick.
  const world = new CollisionWorld([box(0, 0, 6, 0.4)], BOUNDS);

  it('blocks a straight walk through a wall and allows one past it', () => {
    expect(clear(world, [0, -2], [0, 2])).toBe(false);
    expect(clear(world, [-5, -2], [-5, 2])).toBe(true);
    expect(clear(world, [0, -2], [2, -1])).toBe(true);
  });

  it('keeps a body width away from faces', () => {
    expect(clear(world, [-5, -0.7], [5, -0.7])).toBe(true);
    expect(clear(world, [-5, -0.55], [5, -0.55])).toBe(false);
    // A walk that would end with the body in the wall.
    expect(clear(world, [-5, -1.2], [0, -0.5])).toBe(false);
  });

  it('rounds corners instead of treating them as square', () => {
    // 45° past the corner at (3, 0.2), nearest approach 0.42 m: more than the radius.
    const offset = 0.42 * Math.SQRT2;
    expect(clear(world, [3 + offset + 1, 0.2 - 1], [3 - 1, 0.2 + offset + 1])).toBe(true);
    const tight = 0.38 * Math.SQRT2;
    expect(clear(world, [3 + tight + 1, 0.2 - 1], [3 - 1, 0.2 + tight + 1])).toBe(false);
  });

  it('lets a body that touches a wall move along it or away, but not into it', () => {
    const touching = -0.2 - RADIUS;
    expect(clear(world, [0, touching], [2, touching])).toBe(true);
    expect(clear(world, [0, touching], [1, touching - 2])).toBe(true);
    expect(clear(world, [0, touching], [1, touching + 0.3])).toBe(false);
  });

  it('handles posts and rotated boxes', () => {
    const post: Solid = { kind: 'cylinder', x: 0, z: 0, radius: 0.3, minY: 0, maxY: 3 };
    const posts = new CollisionWorld([post], BOUNDS);
    expect(clear(posts, [-3, 0.2], [3, 0.2])).toBe(false);
    expect(clear(posts, [-3, 0.75], [3, 0.75])).toBe(true);

    // A plank turned by 45° reaches about 1.41 m along each diagonal.
    const turned = new CollisionWorld([box(0, 0, 4, 0.2, 2, Math.PI / 4)], BOUNDS);
    expect(clear(turned, [-1, -1.2], [1.2, 1])).toBe(false);
    expect(clear(turned, [-3, 1], [0.5, 3.5])).toBe(true);
  });

  it('ignores what is above the body or low enough to step over', () => {
    const lintel = new CollisionWorld([box(0, 0, 6, 0.4, 3, 0, 1.2)], BOUNDS);
    expect(clear(lintel, [0, -2], [0, 2])).toBe(true);
    const kerb = new CollisionWorld([box(0, 0, 6, 0.4, 0.08)], BOUNDS);
    expect(clear(kerb, [0, -2], [0, 2])).toBe(true);
  });

  it('tells whether a body fits at a spot', () => {
    expect(world.isCircleFree(0, -0.2 - RADIUS, RADIUS, ...BODY)).toBe(true);
    expect(world.isCircleFree(0, -0.5, RADIUS, ...BODY)).toBe(false);
    expect(world.isCircleFree(3.3, 0.5, RADIUS, ...BODY)).toBe(true);
    expect(world.isCircleFree(0, 0, RADIUS, 2.5, 3)).toBe(true);
    // A walk of no length is the same question.
    expect(clear(world, [0, -0.5], [0, -0.5])).toBe(false);
  });
});

describe('CollisionWorld line of sight', () => {
  const crate = box(0, 0, 1, 1, 0.9);
  const world = new CollisionWorld([crate, box(10, 0, 0.3, 6, 2.2)], BOUNDS);
  const eye = (x: number, z: number, y = 0.5) => ({ x, y, z });

  it('is blocked by a wall and free beside it', () => {
    expect(world.hasLineOfSight(eye(8, 0), eye(12, 0, 1.2))).toBe(false);
    expect(world.hasLineOfSight(eye(8, 0), eye(12, 2, 1.2))).toBe(false);
    expect(world.hasLineOfSight(eye(8, 0), eye(12, 9, 1.2))).toBe(true);
    expect(world.hasLineOfSight(eye(8, 0), eye(9, 2, 1.2))).toBe(true);
  });

  it('passes over a low prop only at a flat enough angle', () => {
    // A small dog right in front of a crate does not see the head of a player behind it…
    expect(world.hasLineOfSight(eye(-1.5, 0, 0.42), eye(0.9, 0, 1.2))).toBe(false);
    // …a dog further away looks over the crate…
    expect(world.hasLineOfSight(eye(-6, 0, 0.6), eye(1.2, 0, 1.24))).toBe(true);
    // …unless the player is far behind it, where the crate covers more.
    expect(world.hasLineOfSight(eye(-1.5, 0, 0.42), eye(4, 0, 1.24))).toBe(false);
    expect(world.hasLineOfSight(eye(-1.5, 0, 1), eye(1.5, 0, 1))).toBe(true);
  });

  it('ends at the target: what lies behind it does not matter', () => {
    expect(world.hasLineOfSight(eye(5, 0), eye(9, 0, 1.2))).toBe(true);
  });
});

describe('NavGraph', () => {
  // A square with one side missing, and a lone waypoint.
  const waypoints: Waypoint[] = [
    { id: 'a', x: 0, z: 0 },
    { id: 'b', x: 4, z: 0 },
    { id: 'c', x: 4, z: 3 },
    { id: 'd', x: 0, z: 3 },
    { id: 'far', x: 20, z: 20 },
  ];
  const graph = new NavGraph(waypoints, [
    [0, 1],
    [1, 2],
    [2, 3],
  ]);

  /** Shortest distances from the given starts, and where each waypoint is reached from. */
  const spread = (target: NavGraph, starts: Record<number, number>, avoid = -1) => {
    const distances = new Float64Array(target.size).fill(Infinity);
    for (const [index, distance] of Object.entries(starts)) distances[Number(index)] = distance;
    const previous = new Int16Array(target.size);
    target.spread(distances, previous, avoid);
    return { distances: [...distances], previous: [...previous] };
  };

  it('finds the shortest way from a start to every waypoint', () => {
    expect(spread(graph, { 0: 0 })).toEqual({
      distances: [0, 4, 7, 11, Infinity],
      previous: [-1, 0, 1, 2, -1],
    });
    expect(spread(graph, { 3: 0 }).distances.slice(0, 4)).toEqual([11, 7, 4, 0]);
  });

  it('weighs several starts by how far away they are', () => {
    // One step from `a` and five from `d`: `c` is nearer by way of `a`, `d` is nearest directly.
    expect(spread(graph, { 0: 1, 3: 5 })).toEqual({
      distances: [1, 5, 8, 5, Infinity],
      previous: [-1, 0, 1, -1, -1],
    });
  });

  it('prefers a shortcut once there is one', () => {
    const shortcut = new NavGraph(waypoints, [...graph.links, [3, 0]]);
    // `c` is as far either way; `d` is settled first and claims it.
    expect(spread(shortcut, { 0: 0 })).toEqual({
      distances: [0, 4, 7, 3, Infinity],
      previous: [-1, 0, 3, 0, -1],
    });
  });

  it('goes the long way around a waypoint that is to be avoided, or not at all', () => {
    const loop = new NavGraph(waypoints, [...graph.links, [3, 0]]);
    expect(spread(loop, { 0: 0 }, 1).distances).toEqual([0, Infinity, 7, 3, Infinity]);
    expect(spread(loop, { 0: 0 }, 1).previous).toEqual([-1, -1, 3, 0, -1]);
    expect(spread(graph, { 0: 0 }, 1).distances).toEqual([
      0,
      Infinity,
      Infinity,
      Infinity,
      Infinity,
    ]);
  });

  it('rejects duplicate ids and links to nowhere', () => {
    const twin = { id: 'a', x: 1, z: 1 };
    expect(() => new NavGraph([...waypoints, twin], [])).toThrow(/unique/);
    expect(() => new NavGraph(waypoints, [[0, 9]])).toThrow(/Bad link/);
    expect(() => new NavGraph(waypoints, [[2, 2]])).toThrow(/Bad link/);
  });

  it('derives links from what can be walked, up to a length', () => {
    const links = linkWaypoints(waypoints, 5, (from, to) => from.id !== 'd' && to.id !== 'd');
    expect(links).toEqual([
      [0, 1],
      [0, 2],
      [1, 2],
    ]);
  });
});

describe('NavigationSystem', () => {
  // A wall along X from -6 to 6 with a waypoint off each end and one on either side.
  const waypoints: Waypoint[] = [
    { id: 'west', x: -8, z: 0 },
    { id: 'east', x: 8, z: 0 },
    { id: 'north', x: 0, z: -5 },
    { id: 'south', x: 0, z: 5 },
  ];
  const [WEST, EAST] = [0, 1];
  const options = {
    radius: 0.36,
    height: 0.75,
    stepHeight: 0.12,
    area: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 },
    maxLinkLength: 12,
  };
  const world = new CollisionWorld([box(0, 0, 12, 0.4), box(0, 9, 3, 3)], BOUNDS);
  const nav = new NavigationSystem(world, waypoints, options);

  /** The spots of a route, the start included. */
  const spots = (route: Route, fromX: number, fromZ: number): [number, number][] => {
    const result: [number, number][] = [[fromX, fromZ]];
    for (let i = 0; i < route.remaining; i += 1) result.push([route.aheadX(i), route.aheadZ(i)]);
    return result;
  };
  const plan = (
    from: [number, number],
    to: [number, number],
    preferred = -1,
    avoid = -1,
    close = false,
  ) => {
    const route = new Route();
    nav.plan(route, from[0], from[1], to[0], to[1], preferred, avoid, close);
    return { route, spots: spots(route, from[0], from[1]) };
  };

  it('links waypoints that see each other and not the ones behind the wall', () => {
    const ids = nav.graph.links.map(
      ([a, b]) => `${waypoints[a]?.id ?? '?'}-${waypoints[b]?.id ?? '?'}`,
    );
    expect(ids.sort()).toEqual(['east-north', 'east-south', 'west-north', 'west-south']);
  });

  it('goes straight when nothing is in the way', () => {
    const { route, spots: way } = plan([0, -3], [4, -2]);
    expect(way).toEqual([
      [0, -3],
      [4, -2],
    ]);
    expect([route.reachesGoal, route.firstWaypoint]).toEqual([true, -1]);
  });

  it('goes around the nearer end of a wall, on legs that are all walkable', () => {
    const { route, spots: way } = plan([2, -3], [2, 3]);
    expect(way).toEqual([
      [2, -3],
      [8, 0],
      [2, 3],
    ]);
    expect([route.reachesGoal, route.firstWaypoint]).toEqual([true, EAST]);
    way.slice(1).forEach(([x, z], index) => {
      const [fromX = 0, fromZ = 0] = way[index] ?? [];
      expect(nav.canWalk(fromX, fromZ, x, z)).toBe(true);
    });
    expect(plan([-2, -3], [-2, 3]).route.firstWaypoint).toBe(WEST);
  });

  it('sticks to the way it is on unless another is clearly shorter', () => {
    // Slightly nearer to the west end, but already heading east.
    expect(plan([-0.2, -3], [-0.2, 3]).route.firstWaypoint).toBe(WEST);
    expect(plan([-0.2, -3], [-0.2, 3], EAST).route.firstWaypoint).toBe(EAST);
    expect(plan([-3, -3], [-3, 3], EAST).route.firstWaypoint).toBe(WEST);
  });

  it('takes another way around a waypoint it could not get to', () => {
    // The wall hides its east end from both the start and the goal, so the detour swings wide.
    const { route, spots: way } = plan([-2, -3], [-2, 3], -1, WEST);
    expect(way).toEqual([
      [-2, -3],
      [0, -5],
      [8, 0],
      [0, 5],
      [-2, 3],
    ]);
    expect(route.reachesGoal).toBe(true);
  });

  it('gets as close as it can if the only way leads over that waypoint', () => {
    const oneWay = new NavigationSystem(world, waypoints.slice(0, 1), options);
    const route = new Route();
    oneWay.plan(route, -2, -3, -2, 3);
    expect([route.reachesGoal, route.remaining]).toEqual([true, 2]);
    oneWay.plan(route, -2, -3, -2, 3, -1, WEST);
    expect([route.reachesGoal, route.remaining]).toEqual([false, 0]);
  });

  it('ends as close as the waypoints get when the goal cannot be reached', () => {
    // The goal lies inside the block at (0, 9).
    const { route, spots: way } = plan([2, -3], [0, 9]);
    expect(route.reachesGoal).toBe(false);
    expect(way.at(-1)).toEqual([0, 5]);
    expect(way).toHaveLength(3);
  });

  it('walks right up to a goal that is too close to a wall for it, round the wall if need be', () => {
    // Behind the wall, 0.3 m from its face: somebody thin stands there, but no walker does.
    for (const from of [
      [2, -3],
      [2, 3],
      [2, 0.7],
    ] as const) {
      const { route, spots: way } = plan([...from], [2, 0.5], -1, -1, true);
      expect(route.reachesGoal).toBe(false);
      const [x = 0, z = 0] = way.at(-1) ?? [];
      expect(z).toBeGreaterThan(0.2);
      expect(Math.hypot(x - 2, z - 0.5)).toBeLessThan(0.9);
      way.slice(1).forEach(([toX, toZ], index) => {
        const [fromX = 0, fromZ = 0] = way[index] ?? [];
        expect(nav.canWalk(fromX, fromZ, toX, toZ)).toBe(true);
      });
    }
  });

  it('keeps goals inside the area', () => {
    const { route, spots: way } = plan([0, -3], [0, -30]);
    expect(way.at(-1)).toEqual([0, -12]);
    expect(route.reachesGoal).toBe(true);
    expect(nav.canWalk(0, -3, 0, -30)).toBe(false);
    expect(nav.isFree(0, -30)).toBe(false);
  });

  it('picks free spots near a center, the same ones for the same seed', () => {
    const pick = (seed: number): [number, number][] => {
      const random = createRandom(seed);
      const spot = { x: 0, z: 0 };
      return Array.from({ length: 30 }, () => {
        expect(nav.pickSpotNear(0, 1, 3, random, spot)).toBe(true);
        return [spot.x, spot.z];
      });
    };
    const first = pick(5);
    expect(first).toEqual(pick(5));
    expect(first).not.toEqual(pick(6));
    for (const [x, z] of first) {
      expect(Math.hypot(x, z - 1)).toBeLessThanOrEqual(3);
      expect(nav.isFree(x, z)).toBe(true);
    }
    // Both sides of the wall turn up.
    expect(first.some(([, z]) => z < -0.7) && first.some(([, z]) => z > 0.7)).toBe(true);
  });

  it('finds no spot inside something solid', () => {
    expect(nav.pickSpotNear(0, 9, 0.5, createRandom(1), { x: 0, z: 0 })).toBe(false);
  });

  it('retreats away from a threat and never towards it first', () => {
    const spot = { x: 0, z: 0 };
    // Threatened from the west on the north side: the east end, not the nearer west end.
    expect(nav.pickRetreat(-3, -2, -6, -2, 0, 0, 30, spot)).toBe(true);
    expect(spot).toEqual({ x: 8, z: 0 });
    // Threatened from the east: the other way.
    expect(nav.pickRetreat(3, -2, 6, -2, 0, 0, 30, spot)).toBe(true);
    expect(spot).toEqual({ x: -8, z: 0 });
  });

  it('retreats only within the leash, and nowhere if nothing is left', () => {
    const spot = { x: 0, z: 0 };
    expect(nav.pickRetreat(-3, -2, -6, -2, 0, -5, 6, spot)).toBe(true);
    expect(spot).toEqual({ x: 0, z: -5 });
    expect(nav.pickRetreat(0, -5, -6, -2, 0, -5, 6, spot)).toBe(false);
  });
});
