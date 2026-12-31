import type { RaidPlace, RipeSpot } from '../../pastimes/raid/RaidPlace';
import { BAMBOO_BED } from '../kit/bambooBed';
import { BED } from '../kit/gardenBed';
import { FACING } from '../neighborhood/layout';
import { ARBOUR, furrowBeside, GARDEN_BEDS, rowAt, type GardenSide } from './gardenLayout';
import { GARDEN } from './layout';

/** What is ripe lies on the near side of a bed, so far from its middle. */
const NEAR_SIDE = 0.27;
/** The way through the middle of the garden, and the last bed of the part that is raided. */
const WAY = -33;
const LAST_ROW = 13;
/**
 * What is ripe on the beds in the east, by shares of their length. Its front is the yard behind the
 * player's house, but for one bed; the short ones have one each, and next to the jar and to the
 * corner of the bamboo it lies farther in.
 */
const IN_EAST: readonly (readonly [row: number, shares: readonly number[]])[] = [
  [0, [0.2]],
  [6, [0.34, 0.86]],
  [7, [0.18, 0.88]],
  [8, [0.42]],
  [9, [0.78]],
  [10, [0.72]],
  [11, [0.18, 0.66]],
  [12, [0.12, 0.82]],
  [LAST_ROW, [0.42, 0.88]],
];

/** Something ripe on a bed, so far along it, and the furrow from which one gets at it. */
function ripeOn(side: GardenSide, row: number, share: number): RipeSpot {
  const bed = GARDEN_BEDS.find((each) => each.side === side && each.row === row);
  if (!bed?.crop) throw new Error(`Nothing grows on bed ${String(row)} in the ${side}`);
  const x = bed.minX + (bed.maxX - bed.minX) * share;
  const { crop, z } = bed;
  const stand = { x, z: furrowBeside(side, row) };
  return { x, z: z + NEAR_SIDE, y: BED.height, crop, stand };
}

/** Two on each bed in the west, in turns at either end. */
const RIPE: readonly RipeSpot[] = [
  ...[1, 2, 3, 4, 5, 6, 7].flatMap((row) => [
    ripeOn('west', row, row % 2 === 0 ? 0.16 : 0.32),
    ripeOn('west', row, row % 2 === 0 ? 0.88 : 0.78),
  ]),
  ...IN_EAST.flatMap(([row, shares]) => shares.map((share) => ripeOn('east', row, share))),
];

/** The day bed under the gourds, where `buildGardenFrames` has put it; and its edge to the south. */
const DAY_BED = { x: ARBOUR.x - 0.9, z: ARBOUR.z - 0.2 } as const;
const BESIDE = DAY_BED.z + BAMBOO_BED.width / 2 + 0.2;

/** Hái trộm rau is played in the front of the garden, up to the arbour and a little beyond it. */
export const GARDEN_RAID: RaidPlace = {
  garden: { minX: GARDEN.minX, maxX: GARDEN.maxX, minZ: rowAt(LAST_ROW) - 2, maxZ: GARDEN.maxZ },
  ground: { minX: GARDEN.minX, maxX: GARDEN.maxX, minZ: rowAt(LAST_ROW) - 2, maxZ: 6.4 },
  basket: { x: -34.8, z: 5.1 },
  meeting: { x: -36.4, z: 4.5 },
  kids: [
    { x: -37.3, z: 3.7, yaw: FACING.east - 0.5 },
    { x: -36.9, z: 5.2, yaw: FACING.east + 0.6 },
    { x: -38.1, z: 4.7, yaw: FACING.east },
  ],
  bench: {
    granny: { x: DAY_BED.x - 0.45, z: BESIDE, yaw: FACING.south },
    guard: { x: DAY_BED.x + 0.45, z: BESIDE, yaw: FACING.south },
    height: BAMBOO_BED.height,
  },
  lookouts: [
    { x: WAY, z: rowAt(9.5) },
    { x: WAY, z: rowAt(6.5) },
    { x: WAY + 0.2, z: rowAt(3.5) },
    { x: WAY, z: rowAt(0.5) },
    { x: -38.2, z: rowAt(4.5) + 0.05 },
    { x: -38.4, z: rowAt(1.5) - 0.1 },
    { x: -30.2, z: rowAt(3.5) },
    { x: -27.4, z: rowAt(6.5) },
    { x: -26.9, z: rowAt(10.5) },
    { x: WAY - 0.4, z: rowAt(12.5) },
  ],
  ripe: RIPE,
};
