import {
  courseOf,
  figureAt,
  pointOn,
  START_LINE,
  type CourseId,
} from '../../../../shared/bikeCourses';
import type { BikePlace, RoadsideStand } from '../../pastimes/bikes/BikePlace';
import { FACING } from './layout';

const { x: LINE } = START_LINE;
/** The grass between the road and the hedges, on either side of it. */
const NORTH = 1.7;
const SOUTH = 9.2;
/** The podium stands where everybody has rolled out, across the road from those who look on. */
const PODIUM = LINE - 4;

/** Beside the road where it bends, or where there is something to see: `side` is 1 on the right. */
function besideThe(course: CourseId, spots: readonly (readonly [gone: number, side: number])[]) {
  const line = courseOf(course);
  return spots.map(([gone, side]): RoadsideStand => {
    const at = { x: 0, z: 0, yaw: 0 };
    pointOn(line, gone, side * (figureAt(line, 'rooms', gone) + 0.9), at);
    // They look at the road, and a little to where everybody comes from.
    return { x: at.x, z: at.z, yaw: at.yaw + side * (Math.PI / 2 + 0.35), gone };
  });
}

/** The first part of both of the longer courses. */
const OUT_TO_THE_PASTURE = [
  [23, 1],
  [41, -1],
  [95, 1],
  [149, -1],
  [239, 1],
  [257, -1],
] as const;

/** Đua xe đạp starts on the dike road, a little to the west of the village gate. */
export const BIKE_GROUND: BikePlace = {
  meeting: { x: LINE + 2, z: 3.4 },
  board: { x: LINE + 2, z: 2.1, yaw: FACING.south },
  arch: { x: LINE, north: 3.2, south: 8.8 },
  podium: { x: PODIUM, z: NORTH, yaw: FACING.south },
  beside: [-2.1, 2.1, -2.95, 2.95, -3.7].map((aside, index) => ({
    x: PODIUM - aside,
    z: NORTH + 0.5 + (index % 2) * 0.2,
    yaw: FACING.south + aside * 0.09,
  })),
  parking: [-3.2, -2.55, 1.85, 2.5, 3.15, 3.8, 4.45, 5.1].map((aside) => ({
    ...{ x: PODIUM + aside, z: NORTH - 0.95, yaw: FACING.north },
  })),
  waiting: [
    { x: LINE + 6.1, z: 7.4, yaw: FACING.west },
    { x: LINE + 4.5, z: 4.9, yaw: FACING.west },
    { x: LINE + 4.7, z: 6.9, yaw: FACING.west },
    { x: LINE + 6, z: 5.3, yaw: FACING.west },
  ],
  gate: [
    { x: 0, z: -13 },
    { x: 0, z: 1.2 },
    { x: -1.4, z: 5.4 },
  ],
  flag: { x: LINE - 2.2, z: 3.5, yaw: FACING.east - 0.7 },
  clear: { x: LINE - 0.6, z: 2.1, yaw: FACING.west - 0.35 },
  drum: { x: LINE + 1.7, z: SOUTH + 0.2 },
  drummer: { x: LINE + 1.7, z: SOUTH + 0.95, yaw: FACING.north },
  crowd: [
    { x: LINE + 3.1, z: SOUTH, yaw: FACING.north + 0.3 },
    { x: LINE - 1.3, z: SOUTH + 0.1, yaw: FACING.north - 0.2 },
    { x: LINE - 2.2, z: SOUTH + 0.5, yaw: FACING.north - 0.1 },
    { x: LINE - 3.1, z: SOUTH, yaw: FACING.north },
    { x: LINE - 4.3, z: SOUTH + 0.3, yaw: FACING.north + 0.1 },
    { x: LINE - 5.3, z: SOUTH - 0.1, yaw: FACING.north + 0.2 },
  ],
  serving: { x: PODIUM + 2.9, z: NORTH + 1.55, yaw: FACING.north + 0.75 },
  roadside: {
    hall: besideThe('hall', [
      ...([
        [29, -1],
        [37, 1],
        [69, 1],
        [109, -1],
      ] as const),
      ...([
        [117, -1],
        [148, 1],
        [149, -1],
      ] as const),
    ]),
    fields: besideThe('fields', [
      ...OUT_TO_THE_PASTURE,
      ...([
        [365, 1],
        [399, -1],
        [441, 1],
        [488, 1],
        [521, -1],
        [563, 1],
      ] as const),
    ]),
    village: besideThe('village', [
      ...OUT_TO_THE_PASTURE,
      ...([
        [365, 1],
        [437, -1],
        [527, 1],
        [588, -1],
        [655, 1],
        [723, 1],
        [782, -1],
      ] as const),
      ...([
        [841, 1],
        [893, -1],
        [935, 1],
      ] as const),
    ]),
  },
  homes: [
    { x: 78.9, z: -4.6 },
    { x: 3.3, z: -18.9 },
    { x: 4.5, z: -19 },
    { x: -56, z: -8 },
  ],
};
