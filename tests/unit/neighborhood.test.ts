import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { buildNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { BACKYARD_EARTH } from '../../src/game/world/neighborhood/backyard';
import { POND } from '../../src/game/world/neighborhood/buildPondBlock';
import { BANYAN } from '../../src/game/world/neighborhood/buildVillageYard';
import { isPaved, NEIGHBORHOOD_GROUND } from '../../src/game/world/neighborhood/ground';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import {
  DITCH,
  EDGE,
  HOME_YARD,
  MARKET,
  MEADOW,
  NEIGHBORHOOD_BOUNDS,
  NEIGHBORHOOD_SPAWN,
  ROAD_END,
  ROADSIDE_FENCE,
  TI_GARDEN,
} from '../../src/game/world/neighborhood/layout';
import {
  NEIGHBORHOOD_DOG_AREA,
  NEIGHBORHOOD_DOGS,
  NEIGHBORHOOD_WAYPOINTS,
} from '../../src/game/world/neighborhood/neighborhoodDogs';
import type { CylinderSolid, Solid } from '../../src/game/physics/Solid';
import { POLES } from '../../src/game/world/neighborhood/buildUtilities';
import { RACE_GROUND, RACE_PIER } from '../../src/game/world/neighborhood/raceGround';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { cornersOf } from './cornersOf';
import { createFakeAssets, createFakeMaterials } from './fakeAssets';
import { LAKE } from '../../src/game/world/countryside/eastLayout';
import { SALT_YARD } from '../../src/game/world/countryside/coastFields';
import { GARDEN_EARTH } from '../../src/game/world/countryside/gardenLayout';
import { FRIENDS_YARDS } from '../../src/game/world/countryside/friendsLaneLayout';
import { COAST, SEA_JETTY } from '../../src/game/world/countryside/seaLayout';
import { SOUTH } from '../../src/game/world/countryside/southLayout';
import { insideIslet } from '../../src/game/world/countryside/isletLayout';
import { createNeighborhoodNav, HOP, roam } from './neighborhoodMap';

const DT = 1 / 60;
/** A solid is either low enough to stand on or too tall to get onto, even from another one. */
const BLOCKING = 2.4;

/** On the walk out over the lake heights count from its deck, not from the bottom of the water. */
const isOverLake = (x: number, z: number): boolean =>
  x > LAKE.minX && x < LAKE.maxX && z > LAKE.minZ && z < LAKE.maxZ;

/** Nor on the wharves in the river, which has a bed of its own. */
const isOverRiver = (x: number, z: number): boolean => x < MEADOW.west && insideIslet(x, z) < 0;

/** Nor on the jetty that one jumps from into the sea: `sea.test.ts` climbs about on that. */
const isOverSea = (x: number, z: number): boolean => x > SEA_JETTY.x && x > COAST.shoreAt(z);

/** On the raft that the boats of đua ghe lie at, or on the quay of either of them. */
const isOnRacePier = ({ x, z }: { x: number; z: number }): boolean => {
  const { end, width, quay } = RACE_PIER;
  const [north, south] = [RACE_PIER.z - width / 2, RACE_PIER.z + width / 2];
  if (x > end && x <= MEADOW.west && z > north && z < south) return true;
  return Object.values(RACE_GROUND.lanes).some(
    (lane) => Math.abs(x - lane.quay.x) <= quay.width / 2 && z > quay.end && z <= north,
  );
};

/** Places a visitor should be able to walk to: every lane, yard and landmark. */
const PLACES: Readonly<Record<string, readonly [x: number, z: number]>> = {
  'the dike road, west of the hamlet': [-32, 6],
  'the dike road, east of the hamlet': [32, 6],
  'the end of the dike road': [88.4, 6],
  'the verge along the ditch': [50, 9.4],
  'the market arch': [65, 1.5],
  'the culvert': [65, 11],
  'the middle of the market hall': [65, 27.2],
  'behind the market hall': [65, 35],
  'the square before the hall': [57, 14],
  'the paddy across from the gate': [16, 18],
  'beside the path from the gate': [-1.6, 25],
  'the canal in the south': [-30, 39.5],
  'the far end of the southern paddies': [240, 30],
  'the middle of the market': [65, -10],
  'behind the stalls': [56, -17.2],
  'the tea stall of the market': [76, -5],
  "the repair stall's bicycles": [84.6, -5],
  'the way over the ditch to the communal house': [-24, 11],
  'the yard of the communal house': [-24, 18.2],
  'the steps of the communal house': [-24, 22],
  'beside the communal house': [-12, 28],
  'the paddy behind its wall': [-24, 33.6],
  'the orchard behind the market': [65, -25],
  'under the oldest tree in it': [62.2, -35.4],
  'the far end of the orchard': [55, -39],
  'the west garden': [54, -30],
  'the east garden': [84, -25],
  'the way into the meadow': [-61, -3],
  'the football field': [-61, -21],
  'the mouth of the north goal': [-61, -30.8],
  'the path round the field': [-48, -21],
  "the fisherman's door": [-73.6, -21],
  "the foot of the fisherman's jetty": [-79.2, -24],
  'the end of the road by the river': [-79, 5.9],
  'the corner by the river': [-78.4, -38.4],
  'the tea stall': [-8, 4.2],
  'inside the village gate': [0, -3],
  'the crossroads': [0, -20],
  'the shop yard': [9.6, -17.2],
  "compound A's yard": [-4.6, -4],
  "Vàng's yard": [-5, -13.8],
  "compound C's yard": [-17, -16.2],
  "compound C's garden": [-21.4, -13.6],
  'the yard behind the home by the gate': [-22, -6.4],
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
  'the foot of the jetty': [2.2, POND.z],
  'the path along the pond': [10, -32.3],
  'the areca grove': [17.2, -28],
  "the big house's yard": [9, -35.2],
  'the east lane': [20.4, -33],
  'the back lane, west end': [-20.2, -44.2],
  'the back lane, east end': [20.2, -44.2],
  'the way in to the lane of the friends': [23.4, 1],
  'behind the gap in the fence': [23.6, -20],
  "the first friend's yard": [28.4, -30.4],
  "the first friend's veranda": [30.2, -28.85],
  "the second friend's yard": [28.4, -38.9],
};

/** Whether a player gets through between a post and something else, or sees that there is no gap. */
function fitsBetween(post: CylinderSolid, other: Solid): boolean {
  const [dx, dz] = [post.x - other.x, post.z - other.z];
  let apart = Math.hypot(dx, dz);
  if (other.kind === 'cylinder') apart -= other.radius;
  else {
    const [cos, sin] = [Math.cos(other.yaw), Math.sin(other.yaw)];
    const beside = Math.max(Math.abs(dx * cos - dz * sin) - other.halfX, 0);
    apart = Math.hypot(beside, Math.max(Math.abs(dx * sin + dz * cos) - other.halfZ, 0));
  }
  const gap = apart - post.radius;
  return gap < 0.2 || gap > 2 * PLAYER_CONFIG.radius + 0.05;
}

/** There are too many spots to hand them all to `Math.max` at once. */
const highestOf = (heights: readonly number[]): number =>
  heights.reduce((highest, height) => Math.max(highest, height), -Infinity);

describe('the hamlet', () => {
  const { solids, world } = createNeighborhoodNav();
  // The fields have tests of their own, in `countryside.test.ts`, and so has the coast, in
  // `sea.test.ts`: there the road goes on through the dune.
  const HOME = { ...NEIGHBORHOOD_BOUNDS, minZ: EDGE.north, maxX: ROAD_END.east - 0.4 };
  const walking = roam(world, PLAYER_CONFIG.stepHeight, HOME);
  const jumping = roam(world, HOP, HOME);
  /** The hamlet, the market, the meadow with its two jetties, and the road that joins them. */
  const PARTS = [
    { minX: EDGE.west, maxX: EDGE.east, minZ: EDGE.north - 0.1, maxZ: DITCH.north },
    { minX: MARKET.west, maxX: MARKET.east, minZ: MARKET.north, maxZ: DITCH.north },
    { minX: MEADOW.west, maxX: MEADOW.east, minZ: MEADOW.north, maxZ: DITCH.north },
    { minX: MEADOW.west - 7, maxX: MEADOW.west + 0.5, minZ: -25.2, maxZ: -22.8 },
    { minX: MEADOW.west - 7, maxX: MEADOW.west + 0.5, minZ: 4.5, maxZ: 7.3 },
    { minX: MEADOW.west - 6.6, maxX: MEADOW.west + 0.5, minZ: -17.1, maxZ: -3.7 },
    // The road, and the paddies on its south side down to the canal.
    { minX: ROAD_END.west, maxX: ROAD_END.east, minZ: ROADSIDE_FENCE, maxZ: SOUTH.south + 0.4 },
    // The fields either side of the hamlet and beyond the market, by the gaps along the road.
    { minX: MEADOW.east, maxX: EDGE.west - 1.4, minZ: EDGE.north - 0.1, maxZ: ROADSIDE_FENCE + 1 },
    { minX: MARKET.east, maxX: ROAD_END.east, minZ: EDGE.north - 0.1, maxZ: ROADSIDE_FENCE + 1 },
    // From there round behind the market and into the gap between it and the hamlet.
    { minX: MARKET.west - 1, maxX: ROAD_END.east, minZ: EDGE.north - 0.1, maxZ: MARKET.north },
    { minX: EDGE.east - 0.1, maxX: MARKET.west, minZ: EDGE.north - 0.1, maxZ: ROADSIDE_FENCE },
    { minX: MEADOW.west, maxX: EDGE.west, minZ: EDGE.north - 0.1, maxZ: MEADOW.north },
    // Behind the player's home, Tí's garden beside that, and behind the houses of the friends.
    HOME_YARD,
    TI_GARDEN,
    { ...FRIENDS_YARDS, minX: MARKET.west - 1 },
  ];
  const inside = ({ x, z }: { x: number; z: number }): boolean =>
    isOnRacePier({ x, z }) ||
    PARTS.some((part) => x > part.minX && x < part.maxX && z > part.minZ && z < part.maxZ);

  it('is built from pieces that are low enough to stand on or too tall to climb', () => {
    // What stands out in the fields stands higher or lower; `countryside.test.ts` looks at that.
    // Furniture is as high as it looks, with a barrier on it: nobody gets up on that either.
    const isTopped = ({ x, z, maxY }: Solid): boolean =>
      solids.some((over) => over.unseen && over.x === x && over.z === z && over.minY === maxY);
    const odd = solids.filter((solid) => {
      const { x, z, maxY } = solid;
      const height = maxY - world.terrainHeight(x, z);
      if (z < EDGE.north - 1.5 || height < HOP + 0.05 || height > BLOCKING - 0.05) return false;
      return !isTopped(solid) && !isOverLake(x, z) && !isOverRiver(x, z) && !isOverSea(x, z);
    });
    expect(odd).toEqual([]);
  });

  it('stays within its budget of triangles and draw calls', () => {
    const { object } = buildNeighborhood(createFakeMaterials());
    let triangles = 0;
    let meshes = 0;
    let casters = 0;
    object.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const geometry = (child as Mesh).geometry;
      if (child.castShadow) casters += 1;
      // The stand-in that casts a district's shadow is not seen itself.
      if (!child.layers.isEnabled(0)) return;
      meshes += 1;
      triangles += cornersOf(geometry).length / 3;
    });
    // Seventy districts of at most five surfaces each. The island and the village are never seen
    // from close by together: the haze hides all but a third of them.
    expect(meshes).toBeLessThanOrEqual(190);
    expect(casters).toBeLessThanOrEqual(object.children.length);
    // Leaves, thatch, tiles, worn walls and carved figures, a garden of vegetables one by one, an
    // orchard, the coast, a wood of bamboo in the north, and seven houses for the friends. The haze
    // hides most of it from anywhere: with its shadows, 330,000 to 800,000 triangles are drawn at a
    // time.
    expect(triangles).toBeLessThan(1_580_000);
  });

  it('can be walked from the spawn to every lane, yard and landmark', () => {
    const { radius, height } = PLAYER_CONFIG;
    const { x, z } = NEIGHBORHOOD_SPAWN;
    expect(world.isCircleFree(x, z, radius, 0, height)).toBe(true);
    const missed = Object.entries(PLACES).filter(([, [px, pz]]) => !walking.reaches(px, pz));
    expect(missed.map(([name]) => name)).toEqual([]);
  });

  it('lets a walking player onto the platform of the communal house and out on both jetties', () => {
    const stoodOn = (x: number, z: number, y: number): boolean =>
      walking.spots.some(
        (spot) => Math.hypot(spot.x - x, spot.z - z) < 0.5 && Math.abs(spot.y - y) < 0.05,
      );
    expect(stoodOn(-24, 23.8, 0.28)).toBe(true);
    expect(stoodOn(-83.6, -24, 0.24)).toBe(true);
    expect(stoodOn(-85.2, 5.9, 0.24)).toBe(true);
    // And along the pier of the racing boats, past the quay of either.
    for (const { quay } of Object.values(RACE_GROUND.lanes))
      expect(stoodOn(quay.x, RACE_PIER.z, RACE_PIER.height)).toBe(true);
    // Nobody gets off the end of a jetty, or onto the river beside it.
    const afloat = jumping.spots.filter((spot) => !isOnRacePier(spot));
    expect(afloat.some(({ x }) => x < MEADOW.west - 6.2)).toBe(false);
    expect(jumping.reaches(-82, -20)).toBe(false);
    expect(jumping.reaches(-82, 9)).toBe(false);
  });

  it('keeps a walking player on the ground and inside', () => {
    expect(walking.spots.length).toBeGreaterThan(20_000);
    expect(walking.spots.filter((spot) => !inside(spot))).toEqual([]);
    expect(highestOf(walking.spots.map(({ y }) => y))).toBeLessThanOrEqual(0.5);
  });

  it('keeps a jumping player inside and off everything tall', () => {
    expect(jumping.spots.length).toBeGreaterThan(walking.spots.length);
    expect(jumping.spots.filter((spot) => !inside(spot))).toEqual([]);
    const heights = jumping.spots
      .filter(({ x, z }) => !isOverLake(x, z))
      .map(({ x, y, z }) => y - world.terrainHeight(x, z));
    expect(highestOf(heights)).toBeLessThanOrEqual(HOP);
  });

  it('has no place to get stuck in, with or without jumping', () => {
    expect(walking.traps).toEqual([]);
    expect(jumping.traps).toEqual([]);
  });

  it('leaves no gap beside a utility pole that looks open and is too narrow', () => {
    const { solids } = createNeighborhoodNav();
    const poles = solids
      .filter((solid) => solid.kind === 'cylinder')
      .filter((solid) => Object.values(POLES).some(([x, z]) => solid.x === x && solid.z === z));
    expect(poles.length).toBeGreaterThan(5);
    const wedges = poles.flatMap((pole) =>
      solids
        .filter(
          (other) => other !== pole && !other.unseen && other.minY < 1 && !fitsBetween(pole, other),
        )
        .map((other) => `${pole.x.toFixed(1)},${pole.z.toFixed(1)}: ${JSON.stringify(other)}`),
    );
    expect(wedges).toEqual([]);
  });

  it('keeps the pond dry-shod: nobody stands on the water', () => {
    for (let x = POND.x - POND.sizeX / 2 + 0.8; x < POND.x + POND.sizeX / 2 - 0.8; x += 0.4) {
      expect(jumping.reaches(x, POND.z - 2.5), `x = ${x.toFixed(1)}`).toBe(false);
    }
  });

  it('lays no paving or earth where something solid stands on the ground', () => {
    // Under a house there is no need for a floor; what matters is that lanes are not blocked.
    // Between the beds of the garden stand jars and baskets on purpose: `garden.test.ts` walks
    // there. In the yard of the salt makers there is salt: see `saltFields.test.ts`; and behind the
    // houses are pigs, hens and ducks: see `backyards.test.ts`.
    const earth = NEIGHBORHOOD_GROUND.plan.earth.filter(
      (lane) =>
        !GARDEN_EARTH.includes(lane) && !BACKYARD_EARTH.includes(lane) && lane !== SALT_YARD,
    );
    const blocked: string[] = [];
    for (const { minX, maxX, minZ, maxZ } of earth) {
      // The dike road runs on into the river, and behind the poles that close it.
      const [fromX, toX] = [
        Math.max(minX, ROAD_END.west + 0.6),
        Math.min(maxX, ROAD_END.east - 1.6),
      ];
      for (let x = fromX; x <= toX; x += 0.5) {
        // The lane of the friends goes on north from here: see `friendsLane.test.ts`.
        for (let z = Math.max(minZ, EDGE.north) + 0.4; z <= maxZ - 0.4; z += 0.5) {
          // People stand in a lane on purpose, and leave room to pass: see the story's tests.
          const person = NEIGHBORHOOD_STORY.villagers.some(
            (villager) => Math.hypot(x - villager.x, z - villager.z) < 1,
          );
          if (!person && !walking.reaches(x, z)) blocked.push(`${x.toFixed(1)},${z.toFixed(1)}`);
        }
      }
    }
    expect(blocked).toEqual([]);
    expect(isPaved(0, -10)).toBe(true);
    expect(isPaved(BANYAN.x, BANYAN.z)).toBe(true);
    // Behind the player's home, but not in Tí's garden.
    expect(isPaved(-18.4, -6)).toBe(true);
    expect(isPaved(-21.4, -13.6)).toBe(false);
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
    'c-garden',
    'd-yard-south',
    'e-yard-east',
    'k-yard-east',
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

describe('waypoints of market and meadow', () => {
  const { nav } = createNeighborhoodNav();
  const { graph } = nav;
  const outlying = graph.waypoints
    .map((waypoint, at) => ({ ...waypoint, at }))
    .filter(({ id }) => !NEIGHBORHOOD_WAYPOINTS.some((waypoint) => waypoint.id === id));
  const of = (part: string) => outlying.filter(({ x }) => (part === 'market' ? x > 0 : x < 0));

  it('stand on free ground, a grid of them wherever the ground is open', () => {
    expect(of('market').length).toBeGreaterThan(60);
    expect(of('meadow').length).toBeGreaterThan(50);
    expect(outlying.filter(({ x, z }) => !nav.isFree(x, z)).map(({ id }) => id)).toEqual([]);
  });

  it.each(['market', 'meadow'])('are all linked to one another in the %s', (part) => {
    const here = of(part);
    const [first] = here;
    const distances = new Float64Array(graph.size).fill(Infinity);
    distances[first?.at ?? 0] = 0;
    graph.spread(distances, new Int16Array(graph.size), -1);
    expect(here.filter(({ at }) => distances[at] === Infinity).map(({ id }) => id)).toEqual([]);
    // And to nothing else: no dog walks from one part of the world to another.
    const elsewhere = graph.waypoints.filter(
      (_, at) => !here.some((waypoint) => waypoint.at === at),
    );
    const reached = elsewhere.filter((waypoint) => {
      const at = graph.waypoints.indexOf(waypoint);
      return distances[at] !== Infinity;
    });
    expect(reached.map(({ id }) => id)).toEqual([]);
  });

  it.each([
    ['market', 61.2, -17],
    ['meadow', -73.4, -21.2],
  ] as const)(
    'can be walked to in a straight line from wherever a dog gets in the %s',
    (_part, homeX, homeZ) => {
      const step = 0.4;
      const key = (i: number, j: number): string => `${String(i)}|${String(j)}`;
      const queue = [[Math.round(homeX / step), Math.round(homeZ / step)] as const];
      const seen = new Set([key(...(queue[0] ?? [0, 0]))]);
      const stranded: string[] = [];
      // The queue grows as it is read: the loop ends when nothing new turns up.
      for (const [i, j] of queue) {
        const [x, z] = [i * step, j * step];
        const near = graph.waypoints.some(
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
      expect(seen.size).toBeGreaterThan(4000);
      expect(stranded).toEqual([]);
      // No dog gets out to the paddies, the road or the river.
      const [xs, zs] = [
        [...seen].map((spot) => Number(spot.split('|')[0]) * step),
        [...seen].map((spot) => Number(spot.split('|')[1]) * step),
      ];
      expect(Math.max(...zs)).toBeLessThanOrEqual(NEIGHBORHOOD_DOG_AREA.maxZ + 1e-6);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(47);
    },
  );
});

describe('hamlet dogs', () => {
  const { nav } = createNeighborhoodNav();

  it('live on free ground near a waypoint, well away from the spawn', () => {
    for (const { profile, x, z } of NEIGHBORHOOD_DOGS) {
      expect(nav.isFree(x, z), profile.id).toBe(true);
      const home = nav.graph.waypoints.some((waypoint) =>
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
        // Wherever the whim leads: along the road too, to the river or to the market.
        expect(x > MEADOW.west - 7 && x < ROAD_END.east + 0.5, `x = ${String(x)}`).toBe(true);
        expect(z > EDGE.north && z < SOUTH.south + 0.5, `z = ${String(z)}`).toBe(true);
        expect(scene.debugInfo().riding).toBe(false);
      }
    }
    // A jump from the tallest thing to stand on, and no higher.
    expect(highest).toBeGreaterThan(0.5);
    expect(highest).toBeLessThan(HOP + 1.2);
    scene.dispose();
    // Three and a half minutes of play: eight seconds alone, but longer beside other tests.
  }, 120_000);
});
