import { DOG_AI_CONFIG, DOG_PROFILES } from '../../../data/dogs';
import type { DogPlacement } from '../../entities/Dog/Dog';
import type { Waypoint } from '../../navigation/NavGraph';
import type { Bounds, CollisionWorld } from '../../physics/CollisionWorld';
import { NavigationSystem } from '../../systems/NavigationSystem';
import { EDGE, MARKET, MEADOW } from './layout';

/**
 * Dogs keep north of the dike road, in the hamlet, the market and the meadow, each of which is
 * fenced towards the paddies: no dog follows the player out onto the road, which is the safe
 * place of all three.
 */
export const NEIGHBORHOOD_DOG_AREA: Bounds = {
  minX: MEADOW.west + 0.4,
  maxX: MARKET.east - 0.3,
  minZ: EDGE.north + 0.3,
  maxZ: -0.9,
};

/** In the open ground of market and meadow waypoints stand in a grid of this pitch. */
const GRID = 3;
/** The parts that are laid out with a grid of waypoints, each with a name for their ids. */
const GRIDS: readonly (readonly [name: string, bounds: Bounds])[] = [
  [
    'market',
    { minX: MARKET.west + 1.4, maxX: MARKET.east - 1.4, minZ: MARKET.north + 1.2, maxZ: -1.4 },
  ],
  [
    'meadow',
    { minX: MEADOW.west + 1.4, maxX: MEADOW.east - 1.4, minZ: MEADOW.north + 1.2, maxZ: -1.6 },
  ],
];

/** Waypoints further apart than this are not linked, which keeps routes on the lanes. */
export const NEIGHBORHOOD_LINK_LENGTH = 8;

/**
 * Hand-placed waypoints: along the middle of every lane, at every corner a dog has to turn and in
 * every opening it can pass. Links are derived from what can be walked in a straight line.
 */
export const NEIGHBORHOOD_WAYPOINTS: readonly Waypoint[] = [
  // The main lane, from the village gate to the back lane.
  { id: 'main-gate', x: 0, z: -2.2 },
  { id: 'main-south', x: 0, z: -8 },
  { id: 'main-shop', x: -0.4, z: -13.8 },
  { id: 'crossroads', x: 0, z: -20 },
  { id: 'main-yard', x: 0, z: -26 },
  { id: 'main-pond', x: 0, z: -32.3 },
  { id: 'main-north', x: 0, z: -38.5 },
  { id: 'main-back', x: 0, z: -44.2 },
  // The cross lane, west and east of the crossroads.
  { id: 'cross-yard', x: -6.4, z: -20 },
  { id: 'cross-west', x: -12.4, z: -20 },
  { id: 'cross-far-west', x: -20.2, z: -20 },
  { id: 'cross-shop', x: 6.6, z: -20 },
  { id: 'cross-east', x: 13.4, z: -20 },
  { id: 'cross-far-east', x: 20.2, z: -20 },
  // Vàng's yard behind its open gate.
  { id: 'vang-gate', x: -3.3, z: -13.8 },
  { id: 'vang-yard', x: -5, z: -13.8 },
  { id: 'vang-yard-north', x: -5.2, z: -16.4 },
  { id: 'vang-yard-south', x: -4.3, z: -11.4 },
  // The shop's yard.
  { id: 'shop-yard', x: 9.6, z: -17.2 },
  { id: 'shop-yard-east', x: 11.3, z: -15.4 },
  { id: 'shop-yard-west', x: 7, z: -16 },
  // The west lane and the east lane.
  { id: 'west-lane-south', x: -20.4, z: -25.6 },
  { id: 'west-lane-mid', x: -20.4, z: -33.6 },
  { id: 'west-lane-north', x: -20.4, z: -39 },
  { id: 'east-lane-south', x: 20.4, z: -26 },
  { id: 'east-lane-pond', x: 20.2, z: -32.3 },
  { id: 'east-lane-north', x: 20.4, z: -38.6 },
  // The back lane.
  { id: 'back-far-west', x: -20.2, z: -44.2 },
  { id: 'back-west', x: -15.6, z: -44.2 },
  { id: 'back-passage', x: -11.4, z: -44.2 },
  { id: 'back-mid-west', x: -5.6, z: -44.2 },
  { id: 'back-mid-east', x: 5.6, z: -44.2 },
  { id: 'back-east', x: 12.6, z: -44.2 },
  { id: 'back-far-east', x: 20.2, z: -44.2 },
  // The passage between the village yard and the back lane, and the footpath to the west lane.
  { id: 'passage-north', x: -11.3, z: -41.6 },
  { id: 'passage-south', x: -11.3, z: -35.8 },
  { id: 'footpath-east', x: -13.4, z: -33.6 },
  { id: 'footpath-west', x: -17.4, z: -33.6 },
  // The path along the pond.
  { id: 'pond-west', x: 3.6, z: -32.3 },
  { id: 'pond-mid-west', x: 8.4, z: -32.3 },
  { id: 'pond-mid-east', x: 13.4, z: -32.3 },
  { id: 'pond-east', x: 18.2, z: -32.3 },
  // The village yard: its openings, and round the banyan and the well.
  { id: 'yard-south-west', x: -10.4, z: -22.3 },
  { id: 'yard-south-east', x: -3.5, z: -22.3 },
  { id: 'yard-east', x: -2.6, z: -23.7 },
  { id: 'yard-north-east', x: -2.7, z: -31.4 },
  { id: 'yard-south', x: -7.2, z: -24 },
  { id: 'yard-west', x: -11.5, z: -26 },
  { id: 'yard-north-west', x: -11.3, z: -30.4 },
  { id: 'yard-mid-east', x: -4.5, z: -27.3 },
  { id: 'yard-mid-north', x: -8.3, z: -30.2 },
  { id: 'yard-north', x: -8.4, z: -33.9 },
  { id: 'yard-house', x: -5, z: -35.4 },
  { id: 'nook', x: -13.6, z: -23.3 },
  // The kitchen garden behind its bamboo gate on the passage.
  { id: 'garden-gate', x: -11.4, z: -38.6 },
  { id: 'garden', x: -13.7, z: -38.6 },
  // Compound A.
  { id: 'a-gate', x: -2.2, z: -4.05 },
  { id: 'a-yard', x: -4.9, z: -4.05 },
  { id: 'a-yard-north', x: -5.2, z: -7.6 },
  // Compound C: its yard, the path beside the house and the garden behind.
  { id: 'cross-c', x: -16.4, z: -20 },
  { id: 'c-yard', x: -16.4, z: -15.6 },
  { id: 'c-yard-west', x: -19.4, z: -14.6 },
  { id: 'c-side', x: -14.72, z: -13.9 },
  { id: 'c-side-south', x: -14.72, z: -7.1 },
  { id: 'c-garden', x: -16.6, z: -6.6 },
  { id: 'c-garden-west', x: -21.3, z: -7.1 },
  // Compound D.
  { id: 'd-gate', x: 2.2, z: -9.95 },
  { id: 'd-yard', x: 5, z: -9.95 },
  { id: 'd-yard-south', x: 5.9, z: -6.5 },
  // Compound E, laid out like C.
  { id: 'cross-e', x: 16.4, z: -20 },
  { id: 'e-yard', x: 16.4, z: -15.6 },
  { id: 'e-yard-east', x: 19.4, z: -14.6 },
  { id: 'e-side', x: 14.72, z: -13.9 },
  { id: 'e-side-south', x: 14.72, z: -7.1 },
  { id: 'e-garden', x: 17.2, z: -6.6 },
  { id: 'e-garden-east', x: 19.6, z: -4.6 },
  // The big house: its yard, and the strip west of it that opens onto the back lane.
  { id: 'k-gate', x: 7, z: -32.3 },
  { id: 'k-yard', x: 7, z: -35.2 },
  { id: 'k-yard-east', x: 14.8, z: -35.2 },
  { id: 'k-yard-west', x: 4.3, z: -35.3 },
  { id: 'k-west', x: 4.3, z: -38.4 },
  { id: 'k-west-north', x: 4.2, z: -43 },
  // The areca grove.
  { id: 'grove', x: 16.4, z: -26.6 },
  { id: 'grove-west', x: 14.75, z: -26.2 },
  { id: 'grove-south', x: 16.4, z: -30.6 },
];

/**
 * Hand-placed waypoints of market and meadow, where the grid does not reach or a gap has to be
 * found: the gate of the communal house, the ways round its yard, the fisherman's corner.
 */
export const OUTLYING_WAYPOINTS: readonly Waypoint[] = [
  { id: 'precinct-gate-out', x: 65, z: -18.6 },
  { id: 'precinct-gate', x: 65, z: -20.15 },
  { id: 'precinct-gate-in', x: 65, z: -21.8 },
  { id: 'precinct-north-west', x: 49.2, z: -39.1 },
  { id: 'precinct-north-mid-west', x: 57, z: -39.1 },
  { id: 'precinct-north', x: 65, z: -39.1 },
  { id: 'precinct-north-mid-east', x: 73, z: -39.1 },
  { id: 'precinct-north-east', x: 80.8, z: -39.1 },
  { id: 'hall-west', x: 54.6, z: -34.6 },
  { id: 'hall-east', x: 75.4, z: -34.6 },
  { id: 'hut-door', x: -73.6, z: -21 },
  { id: 'hut-north', x: -78.9, z: -25.6 },
  { id: 'hut-rack', x: -77.9, z: -18.2 },
  { id: 'hut-south', x: -78.6, z: -15.2 },
];

/**
 * Vàng guards the yard behind the open gate at the crossroads; Mực hangs around the far corner of
 * the village yard, next to the passage and the footpath it bolts into. Ú dozes behind the
 * stalls of the market, by the gate of the communal house, far enough from the road for a
 * chase to be one. Bông waits in front of the fisherman's hut by the river.
 */
export const NEIGHBORHOOD_DOGS: readonly DogPlacement[] = [
  { profile: DOG_PROFILES.vang, x: -5.2, z: -15.2, facing: -Math.PI / 2 },
  { profile: DOG_PROFILES.muc, x: -10.4, z: -32.4, facing: -Math.PI * 0.75 },
  { profile: DOG_PROFILES.u, x: 61.2, z: -17, facing: Math.PI },
  { profile: DOG_PROFILES.bong, x: -73.4, z: -21.2, facing: -Math.PI / 2 },
];

/** Room the navigation keeps between a dog and a wall; a waypoint needs a little more. */
const CLEARANCE = 0.06;
const WAYPOINT_ROOM = 0.3;

/**
 * Waypoints for the open ground of market and meadow: a grid, less every spot where something
 * stands and every spot that cannot be walked to from where the dog of that part lives. Lanes
 * need waypoints at their corners; open ground needs them everywhere.
 */
function gridWaypoints(world: CollisionWorld, radius: number, height: number): Waypoint[] {
  const { stepHeight } = DOG_AI_CONFIG;
  const kept: Waypoint[] = [];
  for (const [name, { minX, maxX, minZ, maxZ }] of GRIDS) {
    const columns = Math.round((maxX - minX) / GRID);
    const rows = Math.round((maxZ - minZ) / GRID);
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
    // Spread from the first one a dog at home can walk to, along what the graph will link.
    const home = NEIGHBORHOOD_DOGS.find(({ x }) => x >= minX && x <= maxX);
    const walks = (from: { x: number; z: number }, to: Waypoint): boolean =>
      Math.hypot(to.x - from.x, to.z - from.z) <= NEIGHBORHOOD_LINK_LENGTH &&
      world.isSegmentClear(from.x, from.z, to.x, to.z, radius + CLEARANCE, stepHeight, height);
    const reached = new Set(candidates.filter((waypoint) => home && walks(home, waypoint)));
    for (const from of reached) {
      for (const to of candidates) if (!reached.has(to) && walks(from, to)) reached.add(to);
    }
    kept.push(...candidates.filter((waypoint) => reached.has(waypoint)));
  }
  return kept;
}

/** Navigation over the world's solids, with room for the largest dog on every route. */
export function createNeighborhoodNavigation(world: CollisionWorld): NavigationSystem {
  const profiles = NEIGHBORHOOD_DOGS.map(({ profile }) => profile);
  const radius = Math.max(...profiles.map((profile) => profile.radius));
  const height = Math.max(...profiles.map((profile) => profile.height));
  const waypoints = [
    ...NEIGHBORHOOD_WAYPOINTS,
    ...OUTLYING_WAYPOINTS,
    ...gridWaypoints(world, radius, height),
  ];
  return new NavigationSystem(world, waypoints, {
    radius,
    height,
    stepHeight: DOG_AI_CONFIG.stepHeight,
    area: NEIGHBORHOOD_DOG_AREA,
    maxLinkLength: NEIGHBORHOOD_LINK_LENGTH,
  });
}
