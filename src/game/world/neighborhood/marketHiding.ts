import type { HidePlace } from '../../pastimes/hiding/HidePlace';
import { MARKET_AISLE } from './buildMarket';
import { FACING, MARKET } from './layout';

const [NORTH, SOUTH, WEST, EAST] = [FACING.north, FACING.south, FACING.west, FACING.east];
/** Where customers stand, before the stalls of either row and before the mats along the aisle. */
const [NORTH_ROW, SOUTH_ROW] = [-11.55, -8.25];
const [WEST_MATS, EAST_MATS] = [62.65, 67.35];

/** Trốn tìm is played on the square of the market; whoever counts does it at a pillar of its arch. */
export const MARKET_HIDING: HidePlace = {
  bounds: { minX: MARKET.west, maxX: MARKET.east, minZ: -19.6, maxZ: MARKET.south },
  outlook: -0.7,
  counting: { x: MARKET_AISLE - 2.75, z: -1.05, yaw: SOUTH },
  meeting: { x: 60.5, z: -1.9 },
  kids: [
    { x: 59.7, z: -1.4, yaw: EAST - 0.3 },
    { x: 60.75, z: -1.25, yaw: WEST + 0.3 },
    { x: 60.4, z: -2.75, yaw: 3.0 },
    { x: 59.35, z: -2.45, yaw: EAST + 0.5 },
  ],
  hideouts: [
    { x: 48.2, z: NORTH_ROW, yaw: NORTH },
    { x: 54.7, z: NORTH_ROW, yaw: NORTH },
    { x: 58.4, z: NORTH_ROW, yaw: NORTH },
    { x: 73.2, z: NORTH_ROW, yaw: NORTH },
    { x: 78.8, z: NORTH_ROW, yaw: NORTH },
    { x: 80.1, z: NORTH_ROW, yaw: NORTH },
    { x: 49.4, z: SOUTH_ROW, yaw: SOUTH },
    { x: 53.8, z: SOUTH_ROW, yaw: SOUTH },
    { x: 74.4, z: SOUTH_ROW, yaw: SOUTH },
    { x: 80.6, z: SOUTH_ROW, yaw: SOUTH },
    { x: WEST_MATS, z: -8.4, yaw: WEST },
    { x: WEST_MATS, z: -11.5, yaw: WEST },
    { x: EAST_MATS, z: -6.8, yaw: EAST },
    { x: EAST_MATS, z: -13.1, yaw: EAST },
    { x: 65.9, z: -14.2, yaw: 0.4 },
  ],
  lookouts: [
    { x: 64.9, z: -4.6 },
    { x: 65, z: -8 },
    { x: 65, z: -12.6 },
    { x: 60, z: -9.9 },
    { x: 55.4, z: -9.9 },
    { x: 50, z: -9.9 },
    { x: 70.4, z: -9.9 },
    { x: 75, z: -9.9 },
    { x: 80, z: -9.9 },
  ],
};
