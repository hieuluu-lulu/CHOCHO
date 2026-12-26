import { addArecaPalm } from '../kit/palms';
import { addTree } from '../kit/plants';
import { addLotusPond, KERB_HEIGHT } from '../kit/pond';
import { addFishingPlace } from '../kit/fishingPlace';
import type { WorldBuilder } from '../WorldBuilder';
import { addCompound, addFence, type BuildersOf } from './compounds';
import { POND_COMPOUND, POND_PATH } from './compoundPlan';
import { BACK, FACING, HEDGE, LANE, MAIN } from './layout';

/**
 * The village pond fills the corner north-east of the crossroads, up to the path in the north and
 * the lane in the south; its washing jetty faces the main lane.
 */
export const POND = { x: 9.75, z: -26.75, sizeX: 13.6, sizeZ: 8.8 } as const;
const [WEST, EAST] = [POND.x - POND.sizeX / 2, POND.x + POND.sizeX / 2];
const [NORTH, SOUTH] = [POND.z - POND.sizeZ / 2, POND.z + POND.sizeZ / 2];

/** Where one stands to fish in it: on the jetty, and on the bank all round. `cast` is how far. */
export const POND_FISHING = [
  { x: WEST + 1.4, z: POND.z, yaw: FACING.east, cast: 3, floor: KERB_HEIGHT },
  { x: 6.4, z: NORTH - 0.45, yaw: FACING.south, cast: 3 },
  { x: 12.6, z: NORTH - 0.45, yaw: FACING.south, cast: 2.9 },
  { x: 7.4, z: SOUTH + 0.45, yaw: FACING.north, cast: 3 },
  { x: 13.4, z: SOUTH + 0.45, yaw: FACING.north, cast: 2.8 },
  { x: EAST + 0.45, z: -27.4, yaw: FACING.west, cast: 3.1 },
] as const;

/** Areca palms in a row between the pond and the east lane, their feet clear of the way past it. */
const PALMS: readonly (readonly [x: number, z: number, height: number])[] = [
  [18.05, -25.5, 6.9],
  [18.1, -28.2, 7.4],
  [18.05, -30.9, 6.3],
];

/** Where the kitchen wing of the big house ends, on the east side. */
const KITCHEN_EAST = 16.8;

/** The block north-east of the crossroads: the pond, the row of arecas and the big house. */
export function buildPondBlock(world: WorldBuilder, open: BuildersOf): void {
  // Nothing grows where a float comes down.
  const clear = POND_FISHING.map(({ x, z, yaw, cast }) => ({
    x: x - Math.sin(yaw) * cast,
    z: z - Math.cos(yaw) * cast,
    radius: 0.95,
  }));
  addLotusPond(world, { ...POND, jetty: 'west', clear });
  POND_FISHING.forEach(({ x, z, yaw }, index) => {
    // The first one is on the jetty, where the washing is done.
    const y = index === 0 ? KERB_HEIGHT : 0;
    const shade = index === 2 ? '#2F9E8F' : index === 3 ? '#D8432F' : undefined;
    addFishingPlace(world, { x, y, z, yaw, seed: index, ...(shade && { shade }) });
  });
  addTree(world, { x: 17.75, z: -23, scale: 1.6, solid: true });
  PALMS.forEach(([x, z, height], index) => {
    addArecaPalm(world, { x, z, yaw: index * 1.9, height });
  });

  addCompound(world, POND_COMPOUND, open);
  const front = POND_PATH.minZ - HEDGE;
  addFence(world, 'hedge', MAIN + HEDGE / 2, BACK, MAIN + HEDGE / 2, front);
  addFence(world, 'hedge', LANE - HEDGE / 2, BACK, LANE - HEDGE / 2, front);
  // The house has its back to the back lane. West of it a passage is left open, from the yard
  // to the back lane; the strip behind the kitchen is closed.
  const rear = BACK + HEDGE / 2;
  addFence(world, 'hedge', KITCHEN_EAST, rear, LANE - HEDGE, rear);
}
