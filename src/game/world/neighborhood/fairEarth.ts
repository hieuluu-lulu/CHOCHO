import type { Bounds } from '../../physics/CollisionWorld';
import type { Patch } from '../ground/trails';
import { FAIR_CROSSING } from '../countryside/southLayout';
import { FAIR_ACROSS, FAIR_LANE, NEIGHBORHOOD_FAIR } from './fairGround';
import { area, DITCH, ROAD } from './layout';

/** Over the pipe in the ditch lie slabs, up to the gate. */
export const FAIR_SLABS: Bounds = area(
  FAIR_CROSSING.west,
  ROAD.south,
  FAIR_CROSSING.east,
  DITCH.south + 0.6,
);

const [WAY_IN, SQUARE, NORTH, SOUTH] = [FAIR_SLABS.maxZ, 12.8, 14.5, 27.3] as const;
/** The way across to the communal house, between the second hut of either row and the third. */
const ACROSS = { from: FAIR_ACROSS - 0.9, to: FAIR_ACROSS + 1.1 } as const;

/** So wide is the lane on either side of its middle, piece by piece: feet do not go by a ruler. */
const lane = (from: number, to: number, west: number, east: number): Bounds =>
  area(FAIR_LANE - west, from, FAIR_LANE + east, to);

/** Earth that is trodden hard, in pieces that touch: the square at the gate, the lane, the way across. */
export const FAIR_EARTH: readonly Bounds[] = [
  lane(WAY_IN, SQUARE, 1, 1),
  // Under the mat of the children, and behind the stalls.
  area(FAIR_LANE - 5.9, WAY_IN, FAIR_LANE - 2.7, SQUARE),
  area(FAIR_LANE + 2.5, WAY_IN, FAIR_LANE + 6.3, SQUARE),
  lane(SQUARE, NORTH, 5.9, 6.3),
  lane(NORTH, 16.3, 3.1, 3.05),
  lane(16.3, 18.4, 2.8, 3.1),
  lane(18.4, ACROSS.from, 3.1, 2.75),
  lane(ACROSS.from, ACROSS.to, 6.2, 8.2),
  lane(ACROSS.to, 24.5, 3.05, 2.8),
  lane(24.5, SOUTH, 2.75, 3.1),
  lane(SOUTH, 27.9, 2.4, 2.6),
];

/** And where it is worn bare: under every hut and before its ladder, and round the big one. */
export const FAIR_BARE: readonly Patch[] = [
  ...NEIGHBORHOOD_FAIR.huts.map(({ x, z, foot }, index): Patch => [
    (x + foot.x) / 2,
    (z + foot.z) / 2,
    1.9 + (index % 3) * 0.15,
    1.35 + ((index * 2) % 3) * 0.14,
  ]),
  [FAIR_LANE, 29.4, 3, 2],
  [FAIR_LANE - 3.1, 28.6, 1.5, 1.7],
  [-42.6, 29.2, 2.1, 1.7],
];
