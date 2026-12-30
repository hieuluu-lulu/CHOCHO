import type { ChoiHut, FairPlace } from '../../pastimes/fair/FairPlace';
import type { Stand } from '../../pastimes/group/Stand';
import { BAND_HUT } from '../kit/bandHut';
import { HUT } from '../kit/fairHut';
import { FAIR_MAT } from '../kit/fairMat';
import { FAIR_STALL } from '../kit/fairStalls';
import type { LanternLine } from '../kit/lanternLine';
import { FAIR_PARADE } from './fairParade';
import { FACING } from './layout';

export { BAND_HUT } from '../kit/bandHut';
export { HUT, HUT_DETAIL } from '../kit/fairHut';

/**
 * Bãi hội: the ground beside the communal house on which the fair is held, where two paddies used
 * to be. Two rows of four huts look at each other across the lane down its middle, and at its end
 * stands chòi cái.
 */
export const FAIR_GROUND = { minX: -54.2, maxX: -40, minZ: 11.6, maxZ: 31.9 } as const;

/** The lane down the middle, from the road to chòi cái; and the way across to the communal house. */
export const FAIR_LANE = -47.2;
const LANE = FAIR_LANE;
export const FAIR_ACROSS = 21;
/** The two rows, and how far down each of their huts stands. */
const ROWS = { west: -52.1, east: -42.3 } as const;
const DOWN = [16.2, 19.15, 23.05, 26] as const;
/** One stands so far from the middle of a hut, before its ladder. */
const FOOT = 1.75;

const hutAt = (x: number, z: number, yaw: number, floor: number, foot: number): ChoiHut => ({
  ...{ x, z, yaw, floor },
  foot: { x: x - Math.sin(yaw) * foot, z: z - Math.cos(yaw) * foot },
});

/** None of them looks quite straight across: nobody has measured that. */
const ASKEW = [0.06, -0.035, 0.05, -0.07, -0.05, 0.045, -0.03, 0.065] as const;
const HUTS: readonly ChoiHut[] = ASKEW.map((askew, index) => {
  const z = DOWN[index % DOWN.length] ?? 0;
  const [x, yaw] =
    index < DOWN.length ? [ROWS.west, FACING.east] : ([ROWS.east, FACING.west] as const);
  return hutAt(x, z, yaw + askew, HUT.floor, FOOT);
});
const CHOI_CAI = hutAt(LANE, 29.6, FACING.north, BAND_HUT.floor, 2.1);

const MAT = { x: -51.6, z: 13.4 } as const;
/** The stalls stand side by side with their backs to the ditch. */
const STALLS = { z: 13.4, west: -44, east: -41.5 } as const;
const sellerAt = (x: number): Stand => ({
  ...{ x, z: STALLS.z - FAIR_STALL.seller, yaw: FACING.south },
});

const line = (x1: number, z1: number, x2: number, z2: number, height = 4): LanternLine => ({
  ...{ from: { x: x1, z: z1 }, to: { x: x2, z: z2 }, height },
});
/** The poles stand before the huts, clear of their roofs, and lines go to and fro between them. */
const [WEST, EAST] = [-50.55, -43.85] as const;
const LINES: readonly LanternLine[] = [
  // From the gate over the mat, and along the backs of the stalls.
  line(-48.78, 12.2, -53.6, 12.4, 3.4),
  line(-45.62, 12.2, -40.2, 11.85, 3.4),
  line(-53.5, 14.65, -40.5, 14.65, 4.2),
  line(WEST, 17.67, EAST, 17.67),
  line(WEST, 17.67, EAST, 21.4),
  line(EAST, 21.4, WEST, 24.52),
  line(WEST, 24.52, EAST, 24.52),
  line(EAST, 24.52, WEST, 27.3),
  line(WEST, 27.3, EAST, 27.3),
  // Across to the communal house, between two roofs.
  line(EAST, 21.4, -40.2, 22.2, 3.9),
];

export const NEIGHBORHOOD_FAIR: FairPlace = {
  huts: HUTS,
  bandHut: CHOI_CAI,
  hieu: { x: LANE, z: 26.2, yaw: FACING.north },
  runner: { x: LANE + 1.5, z: 26.7, yaw: FACING.north },
  band: [
    { x: LANE - 0.95, z: 29.5, yaw: FACING.north },
    { x: LANE, z: 29.7, yaw: FACING.north },
    { x: LANE + 0.95, z: 29.5, yaw: FACING.north },
  ],
  mat: {
    middle: MAT,
    seats: [
      { x: MAT.x - 0.8, z: MAT.z + 0.75, yaw: FACING.north },
      { x: MAT.x + 0.8, z: MAT.z + 0.75, yaw: FACING.north },
      { x: MAT.x + 1.45, z: MAT.z - 0.1, yaw: FACING.west },
    ],
    makers: [
      { x: MAT.x - 0.8, z: MAT.z - 0.75, yaw: FACING.south },
      { x: MAT.x + 0.7, z: MAT.z - 0.75, yaw: FACING.south },
    ],
    thick: FAIR_MAT.thick,
  },
  sellers: [sellerAt(STALLS.west), sellerAt(STALLS.east)],
  watchers: [
    { x: LANE - 2.3, z: 17.2, yaw: FACING.south },
    { x: LANE - 1.5, z: 17.5, yaw: FACING.south },
    { x: LANE + 1.7, z: 17.1, yaw: FACING.south },
    { x: LANE + 2.5, z: 17.6, yaw: FACING.south + 0.3 },
    { x: LANE - 2.5, z: 21.4, yaw: FACING.south - 0.5 },
    { x: LANE + 2.6, z: 21.8, yaw: FACING.south + 0.5 },
  ],
  gates: [
    { x: LANE, z: FAIR_GROUND.minZ },
    { x: FAIR_GROUND.maxX, z: FAIR_ACROSS },
  ],
  lines: LINES,
  parade: FAIR_PARADE,
  ground: FAIR_GROUND,
};
