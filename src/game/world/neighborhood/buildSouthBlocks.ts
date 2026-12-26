import { PALETTE } from '../../../data/palette';
import { addBambooBed } from '../kit/bambooBed';
import { addBicycle } from '../kit/bicycle';
import { addKiosk } from '../kit/kiosk';
import { addTree } from '../kit/plants';
import { addBarrel, addCrate } from '../kit/props';
import type { WorldBuilder } from '../WorldBuilder';
import { addCompound, addFence, houseOf, type BuildersOf } from './compounds';
import {
  A_NORTH,
  BLOCK_SPLIT,
  COMPOUND_C,
  D_NORTH,
  HOME_COMPOUND,
  SHOP,
  SOUTH_COMPOUNDS,
} from './compoundPlan';
import { BAMBOO, CROSS, EDGE, FACING, FENCE, HEDGE, MAIN } from './layout';

/** Where the bamboo hedge along the front of the hamlet begins. */
const FRONT = EDGE.south - BAMBOO;
/** The fences and the wall along the cross lane stand on this line. */
const CROSS_LINE = CROSS.south + HEDGE / 2;
/** The rear wall of the house in compound C. */
const COMPOUND_C_REAR = houseOf(COMPOUND_C).maxZ;
const BICYCLES = [PALETTE.accentTurquoise, PALETTE.plasticRed, PALETTE.plasticBlue] as const;

/**
 * Everything south of the cross lane: five compounds, and on the corner of the crossroads the
 * village shop with its yard, where the bicycles are left. The houses that one can go into go into
 * `open`.
 */
export function buildSouthBlocks(world: WorldBuilder, open: BuildersOf): void {
  for (const compound of SOUTH_COMPOUNDS) addCompound(world, compound, open);

  // West of the main lane: between A and B, B's wall on the cross lane, and C's side.
  addFence(world, 'hedge', -BLOCK_SPLIT + FENCE / 2, A_NORTH, -MAIN - HEDGE, A_NORTH);
  addFence(world, 'brick', -BLOCK_SPLIT, CROSS_LINE, -MAIN - 0.4, CROSS_LINE);
  addFence(world, 'bamboo', -BLOCK_SPLIT, CROSS_LINE + FENCE / 2, -BLOCK_SPLIT, A_NORTH);
  // From there on the back of the player's house stands in C's garden, with a fence on either side.
  const { minX, minZ, maxZ } = houseOf(HOME_COMPOUND);
  const back = minX + FENCE / 2;
  addFence(world, 'bamboo', back, COMPOUND_C_REAR, back, minZ);
  addFence(world, 'bamboo', back, maxZ, back, FRONT);
  // East of it: D's side towards the shop, and E's side.
  addFence(world, 'hedge', MAIN + 0.4, D_NORTH, BLOCK_SPLIT - FENCE / 2, D_NORTH);
  addFence(world, 'bamboo', BLOCK_SPLIT, CROSS.south + HEDGE, BLOCK_SPLIT, FRONT);

  addKiosk(world, {
    x: (SHOP.front + SHOP.back) / 2,
    z: (SHOP.north + SHOP.south) / 2,
    yaw: FACING.west,
  });
  addCrate(world, { x: 6.8, z: -13.3, size: 0.7 });
  addBarrel(world, { x: 6.75, z: -14.3 });
  addTree(world, { x: 10.2, z: -13, scale: 1.6, solid: true });
  addBambooBed(world, { x: 8.4, z: -13 });
  // The bicycles stand side by side in the corner, out of everybody's way.
  BICYCLES.forEach((color, index) => {
    addBicycle(world, { x: 13.4 - index * 0.65, z: -13.5, color });
  });
}
