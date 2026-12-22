import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { buildNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { POND } from '../../src/game/world/neighborhood/buildPondBlock';
import { BANYAN } from '../../src/game/world/neighborhood/buildVillageYard';
import { isPaved, NEIGHBORHOOD_GROUND } from '../../src/game/world/neighborhood/ground';
import {
  DITCH,
  EDGE,
  NEIGHBORHOOD_BOUNDS,
  NEIGHBORHOOD_SPAWN,
} from '../../src/game/world/neighborhood/layout';
import {
  NEIGHBORHOOD_DOG_AREA,
  NEIGHBORHOOD_DOGS,
  NEIGHBORHOOD_WAYPOINTS,
} from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets, createFakeMaterials } from './fakeAssets';
import { createNeighborhoodNav, HOP, roam } from './neighborhoodMap';

const DT = 1 / 60;
/** A solid is either low enough to stand on or too tall to get onto, even from another one. */
const BLOCKING = 2.4;

/** Places a visitor should be able to walk to: every lane, yard and landmark. */
const PLACES: Readonly<Record<string, readonly [x: number, z: number]>> = {
  'the dike road, west end': [-19, 6],
  'the dike road, east end': [19, 6],
  'the tea stall': [-8, 4.2],
  'inside the village gate': [0, -3],
  'the crossroads': [0, -20],
  'the shop yard': [9.6, -17.2],
  "compound A's yard": [-4.6, -4],
  "Vàng's yard": [-5, -13.8],
  "compound C's yard": [-17, -15.6],
  "compound C's garden": [-16.6, -6.6],
  "compound E's garden": [17.2, -6.6],
  "compound D's yard": [5, -9.8],
  "compound E's yard": [17, -15.6],
  'the cross lane, west end': [-20.2, -20],
  'the cross lane, east end': [20.2, -20],
  'the village yard': [-7.2, -24],
  'the well': [-8.2, -31.9],
  'the footpath': [-15.4, -33.6],
  'the passage': [-11.3, -39],
  'the kitchen garden': [-13.6, -38.6],
  'the west lane': [-20.4, -33.6],
  'the jetty': [3.4, POND.z],
  'the path along the pond': [10, -32.3],
  'the areca grove': [16.4, -28],
  "the big house's yard": [9, -35.2],
  'the east lane': [20.4, -33],
  'the back lane, west end': [-20.2, -44.2],
  'the back lane, east end': [20.2, -44.2],
};

describe('the hamlet', () => {
  const { solids, world } = createNeighborhoodNav();
  const walking = roam(world, PLAYER_CONFIG.stepHeight);
  const jumping = roam(world, HOP);
  const inside = ({ x, z }: { x: number; z: number }): boolean =>
    x > EDGE.west && x < EDGE.east && z > EDGE.north && z < DITCH.north;

  it('is built from pieces that are low enough to stand on or too tall to climb', () => {
    const odd = solids.filter(({ maxY }) => maxY > HOP && maxY < BLOCKING);
    expect(odd).toEqual([]);
  });

  it('stays within its budget of triangles and draw calls', () => {
    const { object } = buildNeighborhood(createFakeMaterials());
    let triangles = 0;
    let meshes = 0;
    object.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const geometry = (child as Mesh).geometry;
      meshes += 1;
      triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
    });
    expect(meshes).toBeLessThanOrEqual(25);
    expect(triangles).toBeLessThan(110_000);
  });

  it('can be walked from the spawn to every lane, yard and landmark', () => {
    const { radius, height } = PLAYER_CONFIG;
    const { x, z } = NEIGHBORHOOD_SPAWN;
    expect(world.isCircleFree(x, z, radius, 0, height)).toBe(true);
    const missed = Object.entries(PLACES).filter(([, [px, pz]]) => !walking.reaches(px, pz));
    expect(missed.map(([name]) => name)).toEqual([]);
  });

  it('keeps a walking player on the ground and inside', () => {
    expect(walking.spots.length).toBeGreaterThan(5000);
    expect(walking.spots.filter((spot) => !inside(spot))).toEqual([]);
    expect(Math.max(...walking.spots.map(({ y }) => y))).toBeLessThanOrEqual(0.5);
  });

  it('keeps a jumping player inside and off everything tall', () => {
    expect(jumping.spots.length).toBeGreaterThan(walking.spots.length);
    expect(jumping.spots.filter((spot) => !inside(spot))).toEqual([]);
    expect(Math.max(...jumping.spots.map(({ y }) => y))).toBeLessThanOrEqual(HOP);
  });

  it('has no place to get stuck in, with or without jumping', () => {
    expect(walking.traps).toEqual([]);
    expect(jumping.traps).toEqual([]);
  });

  it('keeps the pond dry-shod: nobody stands on the water', () => {
    for (let x = POND.x - POND.sizeX / 2 + 0.8; x < POND.x + POND.sizeX / 2 - 0.8; x += 0.4) {
      expect(jumping.reaches(x, POND.z - 2.5), `x = ${x.toFixed(1)}`).toBe(false);
    }
  });

  it('lays no paving or earth where something solid stands on the ground', () => {
    // Under a house there is no need for a floor; what matters is that lanes are not blocked.
    const { earth } = NEIGHBORHOOD_GROUND.plan;
    const blocked: string[] = [];
    for (const { minX, maxX, minZ, maxZ } of earth) {
      // The dike road runs on behind the poles that close it.
      const [fromX, toX] = [Math.max(minX, EDGE.west + 1.6), Math.min(maxX, EDGE.east - 1.6)];
      for (let x = fromX; x <= toX; x += 0.5) {
        for (let z = minZ + 0.4; z <= maxZ - 0.4; z += 0.5) {
          if (!walking.reaches(x, z)) blocked.push(`${x.toFixed(1)},${z.toFixed(1)}`);
        }
      }
    }
    expect(blocked).toEqual([]);
    expect(isPaved(0, -10)).toBe(true);
    expect(isPaved(BANYAN.x, BANYAN.z)).toBe(true);
    expect(isPaved(-18, -6)).toBe(false);
  });
});

describe('hamlet waypoints', () => {
  const { nav } = createNeighborhoodNav();
  const { graph } = nav;
  const index = (id: string): number => {
    const found = NEIGHBORHOOD_WAYPOINTS.findIndex((waypoint) => waypoint.id === id);
    if (found < 0) throw new Error(`No waypoint ${id}`);
    return found;
  };
  const lengthsFrom = (start: number, avoid = -1): number[] => {
    const distances = new Float64Array(graph.size).fill(Infinity);
    distances[start] = 0;
    graph.spread(distances, new Int16Array(graph.size), avoid);
    return [...distances];
  };
  /** Ends of a line: the far corners of yards and gardens with one way in. */
  const DEAD_ENDS = [
    'nook',
    'garden',
    'a-yard-north',
    'c-yard-west',
    'd-yard-south',
    'e-yard-east',
    'k-yard-east',
    'grove-west',
  ];

  it('stand on free ground inside the dog area', () => {
    const blocked = NEIGHBORHOOD_WAYPOINTS.filter(({ x, z }) => !nav.isFree(x, z));
    expect(blocked.map(({ id }) => id)).toEqual([]);
  });

  it('are all connected, each to at least two others unless it ends a line', () => {
    const lonely = NEIGHBORHOOD_WAYPOINTS.filter(({ id }, at) => {
      const links = graph.links.filter(([from, to]) => from === at || to === at);
      return links.length < (DEAD_ENDS.includes(id) ? 1 : 2);
    });
    expect(lonely.map(({ id }) => id)).toEqual([]);
    const lengths = lengthsFrom(index('crossroads'));
    const unreachable = NEIGHBORHOOD_WAYPOINTS.filter((_, at) => lengths[at] === Infinity);
    expect(unreachable.map(({ id }) => id)).toEqual([]);
  });

  it('form two loops around the main lane', () => {
    // With the main lane cut north of the crossroads, the back lane is still reached both ways.
    const cut = index('main-yard');
    const around = lengthsFrom(index('crossroads'), cut);
    expect(around[index('main-back')]).toBeLessThan(80);
    const westOnly = lengthsFrom(index('cross-far-west'), cut);
    const eastOnly = lengthsFrom(index('cross-far-east'), cut);
    expect(westOnly[index('back-far-west')]).toBeLessThan(30);
    expect(eastOnly[index('back-far-east')]).toBeLessThan(30);
  });

  it('offer shortcuts across the village yard and along the pond', () => {
    const fromCrossroads = lengthsFrom(index('crossroads'));
    const passage = index('back-passage');
    const withoutPassage = lengthsFrom(index('crossroads'), index('passage-south'));
    expect(fromCrossroads[passage]).toBeLessThan((withoutPassage[passage] ?? 0) - 2);

    // Along the pond the way from the main lane to the east lane is as the crow flies; round by
    // the cross lane it would be more than twice that.
    const east = index('east-lane-pond');
    expect(lengthsFrom(index('main-pond'))[east]).toBeCloseTo(20.2, 0);

    const west = index('west-lane-mid');
    const withoutFootpath = lengthsFrom(index('yard-north'), index('footpath-east'));
    expect(lengthsFrom(index('yard-north'))[west]).toBeLessThan((withoutFootpath[west] ?? 0) - 10);
  });

  it('lead through the big house yard by the passage west of it, and nowhere else', () => {
    // Beside the west gable a dog walks from the yard out to the back lane.
    expect(nav.canWalk(4.3, -38.4, 4.2, -43)).toBe(true);
    // The strip behind the kitchen is hedged off from the back lane.
    expect(nav.canWalk(17.4, -40, 17.4, -44)).toBe(false);
    // And the nook south of house F is open up to the jar and the banana plant in its far corner.
    expect(nav.canWalk(-13.6, -23.3, -16.2, -23.3)).toBe(true);
  });

  it('can be walked to in a straight line from wherever a dog can get', () => {
    const step = 0.4;
    const key = (i: number, j: number): string => `${String(i)}|${String(j)}`;
    const start = NEIGHBORHOOD_WAYPOINTS[index('crossroads')] ?? { x: 0, z: 0 };
    const queue = [[Math.round(start.x / step), Math.round(start.z / step)] as const];
    const seen = new Set([key(...(queue[0] ?? [0, 0]))]);
    const stranded: string[] = [];
    // The queue grows as it is read: the loop ends when nothing new turns up.
    for (const [i, j] of queue) {
      const [x, z] = [i * step, j * step];
      const near = NEIGHBORHOOD_WAYPOINTS.some(
        (waypoint) =>
          Math.hypot(waypoint.x - x, waypoint.z - z) < 9 &&
          nav.canWalk(x, z, waypoint.x, waypoint.z),
      );
      if (!near) stranded.push(`${x.toFixed(1)},${z.toFixed(1)}`);
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const next = [i + di, j + dj] as const;
        if (seen.has(key(...next))) continue;
        if (!nav.canWalk(x, z, next[0] * step, next[1] * step)) continue;
        seen.add(key(...next));
        queue.push(next);
      }
    }
    expect(seen.size).toBeGreaterThan(3000);
    expect(stranded).toEqual([]);
  });
});

describe('hamlet dogs', () => {
  const { nav } = createNeighborhoodNav();

  it('live on free ground near a waypoint, well away from the spawn', () => {
    for (const { profile, x, z } of NEIGHBORHOOD_DOGS) {
      expect(nav.isFree(x, z), profile.id).toBe(true);
      const home = NEIGHBORHOOD_WAYPOINTS.some((waypoint) =>
        nav.canWalk(x, z, waypoint.x, waypoint.z),
      );
      expect(home, profile.id).toBe(true);
      const fromSpawn = Math.hypot(x - NEIGHBORHOOD_SPAWN.x, z - NEIGHBORHOOD_SPAWN.z);
      expect(fromSpawn, profile.id).toBeGreaterThan(profile.loseSightRadius);
    }
  });

  it('leave the dike road outside the village gate alone', () => {
    expect(NEIGHBORHOOD_SPAWN.z).toBeGreaterThan(NEIGHBORHOOD_DOG_AREA.maxZ + 3);
    expect(nav.isFree(NEIGHBORHOOD_SPAWN.x, NEIGHBORHOOD_SPAWN.z)).toBe(false);
    expect(NEIGHBORHOOD_BOUNDS.maxZ).toBeGreaterThan(DITCH.south);
  });
});

describe('NeighborhoodScene', () => {
  function setup() {
    const scene = new NeighborhoodScene(createFakeAssets());
    const run = (seconds: number, actions: Partial<PlayerActions> = {}): void => {
      for (let i = 0; i < Math.round(seconds / DT); i += 1) scene.update(DT, actionsWith(actions));
    };
    const read = (name: string): number => Number(scene.debugInfo()[name]);
    return { scene, run, read };
  }

  /** Deterministic random numbers in [0, 1). */
  function createRandom(seed: number): () => number {
    let state = seed;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  it('spawns the player on the dike road, with both dogs at home and unbothered', () => {
    const { scene, run, read } = setup();
    run(10);
    expect([read('x'), read('y'), read('z')]).toEqual([
      NEIGHBORHOOD_SPAWN.x,
      0,
      NEIGHBORHOOD_SPAWN.z,
    ]);
    const info = scene.debugInfo();
    expect(['IDLE', 'WANDER']).toContain(info['vang.state']);
    expect(['IDLE', 'WANDER']).toContain(info['muc.state']);
    scene.dispose();
  });

  it('lets the player walk in through the village gate and up the main lane', () => {
    const { scene, run, read } = setup();
    run(6, { moveY: 1, sprint: true });
    expect(read('z')).toBeLessThan(-20);
    expect(Math.abs(read('x'))).toBeLessThan(0.5);
    expect(read('y')).toBe(0);
    scene.dispose();
  });

  it('has Vàng come after a player who walks into its yard', () => {
    const { scene, run, read } = setup();
    run(3.2, { moveY: 1, sprint: true });
    expect(read('z')).toBeLessThan(-12);
    // Turn left, towards the open gate, and walk in.
    run(DT, { lookX: -Math.PI / 2 });
    const states = new Set<unknown>();
    for (let step = 0; step < 600 && !states.has('CHASE_PLAYER'); step += 1) {
      run(DT, step < 70 ? { moveY: 1 } : {});
      states.add(scene.debugInfo()['vang.state']);
    }
    expect(states).toContain('CHASE_PLAYER');
    scene.respawnPlayer();
    run(1);
    expect(scene.debugInfo()['vang.state']).not.toBe('CHASE_PLAYER');
    scene.dispose();
  });

  it('never loses a player who runs and jumps about at random for minutes', () => {
    const { scene, run, read } = setup();
    const random = createRandom(7);
    let highest = 0;
    for (let burst = 0; burst < 420; burst += 1) {
      // Every half second a new whim; mostly forwards, so the player really gets around.
      const actions = {
        moveX: random() * 2 - 1,
        moveY: random() * 1.6 - 0.4,
        sprint: random() < 0.7,
      };
      const turn = (random() - 0.5) * 0.12;
      for (let step = 0; step < 30; step += 1) {
        run(DT, { ...actions, lookX: turn, jumpPressed: random() < 0.04 });
        highest = Math.max(highest, read('y'));
        const [x, z] = [read('x'), read('z')];
        expect(x > EDGE.west && x < EDGE.east, `x = ${String(x)}`).toBe(true);
        expect(z > EDGE.north && z < DITCH.north, `z = ${String(z)}`).toBe(true);
      }
    }
    // A jump from the tallest thing to stand on, and no higher.
    expect(highest).toBeGreaterThan(0.5);
    expect(highest).toBeLessThan(HOP + 1.2);
    scene.dispose();
  });
});
