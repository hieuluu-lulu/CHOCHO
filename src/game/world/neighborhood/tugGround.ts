import type { TugPlace } from '../../pastimes/tug/TugPlace';
import { FACING, FENCE, PRECINCT } from './layout';

/** The open half of the yard, before the incense urn: from here two whole sides have room. */
const MIDDLE = { x: -17.4, z: 18.1 } as const;
/** The children stand about north of the rope, where one comes in from the gate. */
const NORTH = MIDDLE.z - 2.3;

/** Kéo co is played before the communal house, with the rope along its front. */
export const TUG_GROUND: TugPlace = {
  middle: MIDDLE,
  meeting: { x: MIDDLE.x - 1.6, z: NORTH },
  kids: [
    { x: MIDDLE.x - 2.7, z: NORTH - 0.5, yaw: FACING.east - 0.5 },
    { x: MIDDLE.x - 2.9, z: NORTH + 0.6, yaw: FACING.east + 0.3 },
    { x: MIDDLE.x - 1.8, z: NORTH - 1.2, yaw: FACING.south },
    { x: MIDDLE.x - 0.3, z: NORTH - 0.6, yaw: FACING.west + 0.5 },
    { x: MIDDLE.x + 0.7, z: NORTH + 0.3, yaw: FACING.west },
    { x: MIDDLE.x + 1.6, z: NORTH - 0.3, yaw: FACING.west + 0.2 },
  ],
  drum: { x: MIDDLE.x, z: MIDDLE.z + 2.2 },
  drummer: { x: MIDDLE.x, z: MIDDLE.z + 2.95, yaw: FACING.north },
  ground: {
    minX: PRECINCT.west + FENCE + 0.4,
    maxX: PRECINCT.east - FENCE - 0.4,
    minZ: PRECINCT.north + FENCE + 0.4,
    maxZ: 23.5,
  },
};
