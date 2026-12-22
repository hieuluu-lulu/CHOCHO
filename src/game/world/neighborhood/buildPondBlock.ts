import { addBambooBed } from '../kit/bambooBed';
import { addDryingTray } from '../kit/farmyard';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant, addTree } from '../kit/plants';
import { addLotusPond } from '../kit/pond';
import type { WorldBuilder } from '../WorldBuilder';
import { addCompound, addFence } from './compounds';
import { POND_COMPOUND, POND_PATH } from './compoundPlan';
import { BACK, HEDGE, LANE, MAIN } from './layout';

/** The village pond, north-east of the crossroads; its washing jetty faces the main lane. */
export const POND = { x: 9.2, z: -27, sizeX: 10, sizeZ: 7.6 } as const;

/** The areca grove between the pond and the east lane. */
const PALMS: readonly (readonly [x: number, z: number, height: number])[] = [
  [15.3, -24.6, 6.9],
  [17.4, -25.7, 6.2],
  [15.5, -27.5, 7.4],
  [17.3, -28.9, 6.5],
  [15.4, -30.2, 6],
];

/** Where the kitchen wing of the big house ends, on the east side. */
const KITCHEN_EAST = 16.8;

/** The block north-east of the crossroads: the pond, the areca grove and the big house. */
export function buildPondBlock(world: WorldBuilder): void {
  addLotusPond(world, { ...POND, jetty: 'west' });
  addTree(world, { x: 3.35, z: -24.3, scale: 1.6, solid: true });

  PALMS.forEach(([x, z, height], index) => {
    addArecaPalm(world, { x, z, yaw: index * 1.9, height });
  });
  addBambooBed(world, { x: 16.5, z: -23.3 });
  addDryingTray(world, { x: 16.5, z: -26.6, yaw: 0.5, load: 'peanut' });
  addBananaPlant(world, { x: 17.7, z: -30.9, yaw: 2, scale: 1.6, solid: true });

  addCompound(world, POND_COMPOUND);
  const front = POND_PATH.minZ - HEDGE;
  addFence(world, 'hedge', MAIN + HEDGE / 2, BACK, MAIN + HEDGE / 2, front);
  addFence(world, 'hedge', LANE - HEDGE / 2, BACK, LANE - HEDGE / 2, front);
  // The house has its back to the back lane. West of it a passage is left open, from the yard
  // to the back lane; the strip behind the kitchen is closed.
  const rear = BACK + HEDGE / 2;
  addFence(world, 'hedge', KITCHEN_EAST, rear, LANE - HEDGE, rear);
}
