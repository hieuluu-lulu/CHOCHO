import { PALETTE } from '../../../data/palette';
import { addBicycle } from '../kit/bicycle';
import { addCountryGate, COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { COUNTRY_HOUSE_VERANDA } from '../kit/countryHouse';
import { addClayJar, addHaystack } from '../kit/farmyard';
import { addBananaPlant } from '../kit/banana';
import { addShadeTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addShed } from '../kit/sheds';
import { addShrine } from '../kit/shrine';
import { addLowWall } from '../kit/walls';
import { addWell } from '../kit/well';
import type { WorldBuilder } from '../WorldBuilder';
import { addFence, addOpenHouse, HOUSE_DEPTH, type BuildersOf } from './compounds';
import { WEATHERED } from './compoundPlan';
import { BACK, CROSS, FACING, FENCE, HEDGE, LANE, MAIN, run } from './layout';
import { HOUSE_PLANS } from './neighbourPlan';
import { friendsHouse } from './neighbourRooms';

/** The village yard: open to the main lane and the cross lane, houses F and H on its other sides. */
export const VILLAGE_YARD = { minX: -12.3, maxX: -MAIN, minZ: -34.6, maxZ: CROSS.north } as const;
/** The old banyan in the middle of the yard, and the well north-east of it. */
export const BANYAN = { x: -7.2, z: -27.2 } as const;
export const WELL = { x: -5.3, z: -31.9 } as const;
/** The passage from the yard to the back lane, between the garden and house H. */
export const PASSAGE = { minX: VILLAGE_YARD.minX, maxX: -10.5 } as const;
/** The footpath from the yard to the west lane, between house F and the garden. */
export const FOOTPATH = { minZ: VILLAGE_YARD.minZ, maxZ: -32.6 } as const;
/** Where house H's veranda ends; the yard is laid with brick up to it. */
export const H_FRONT = BACK + 0.1 + HOUSE_DEPTH + COUNTRY_HOUSE_VERANDA;

const BANANA = 1.6;
/** House F stands between the west lane and the yard, its veranda on the yard. */
const F = { x: -LANE + 0.1 + HOUSE_DEPTH / 2, z: -28.35, width: HOUSE_PLANS['chu-bay'].width };
export const HOUSE_F = { x: F.x, z: F.z, yaw: FACING.east } as const;
/** House H closes the yard in the north. */
export const HOUSE_H = { x: -6.5, z: BACK + 0.1 + HOUSE_DEPTH / 2, yaw: FACING.south } as const;
/** The garden's gate onto the passage. */
const GARDEN_GATE = { z: -38.6, width: 1.8 } as const;

/** The block north-west of the crossroads: the village yard and what stands around it. */
export function buildVillageYard(world: WorldBuilder, open: BuildersOf): void {
  const { open: his, ...bay } = friendsHouse('chu-bay');
  const { open: hers, ...na } = friendsHouse('na');
  addOpenHouse(open, {
    ...HOUSE_F,
    ...bay,
    wall: PALETTE.sunlitCream,
    room: his,
  });
  addOpenHouse(open, {
    ...HOUSE_H,
    ...na,
    wall: PALETTE.wallBlue,
    roof: WEATHERED,
    room: hers,
  });

  addShadeTree(world, { ...BANYAN, banyan: true });
  addShrine(world, { x: BANYAN.x - 3, z: BANYAN.z, yaw: FACING.east });
  addWell(world, WELL);

  // Low walls to sit on mark the yard off from the lanes without closing it.
  addLowWall(world, run(-8.4, CROSS.north - FENCE / 2, -4.6, CROSS.north - FENCE / 2));
  addLowWall(world, run(-MAIN - FENCE / 2, -29.6, -MAIN - FENCE / 2, -25));
  addStoneBench(world, { x: -3.2, z: -27.3, yaw: FACING.west });
  addBicycle(world, { x: -9.2, z: H_FRONT + 0.5, yaw: Math.PI / 2, color: PALETTE.plasticRed });

  // The nook south of house F, behind a hedge on the cross lane.
  const nook = F.z + F.width / 2;
  addFence(
    world,
    'hedge',
    -LANE,
    CROSS.north - HEDGE / 2,
    VILLAGE_YARD.minX,
    CROSS.north - HEDGE / 2,
  );
  addFence(world, 'hedge', -LANE + HEDGE / 2, nook, -LANE + HEDGE / 2, CROSS.north - HEDGE);
  // Both in the far corner, so that nothing in the nook stands in the way to the rest of it.
  addClayJar(world, { x: -17.3, z: -23.65 });
  addBananaPlant(world, { x: -17.6, z: -22.95, yaw: 1.2, scale: BANANA, solid: true });

  buildGarden(world);
}

/** The kitchen garden in the north-west corner: haystack, hut and banana plants behind bamboo. */
function buildGarden(world: WorldBuilder): void {
  const [west, east] = [-LANE + FENCE / 2, VILLAGE_YARD.minX - FENCE / 2];
  const [north, south] = [BACK + FENCE / 2, VILLAGE_YARD.minZ - FENCE / 2];
  const gateHalf = GARDEN_GATE.width / 2 + COUNTRY_GATE_PILLAR;
  addFence(world, 'bamboo', west, north, west, south);
  addFence(world, 'bamboo', west, north, east, north);
  addFence(world, 'bamboo', west, south, east, south);
  addFence(world, 'bamboo', east, north, east, GARDEN_GATE.z - gateHalf);
  addFence(world, 'bamboo', east, GARDEN_GATE.z + gateHalf, east, south);
  addCountryGate(world, {
    x: east,
    z: GARDEN_GATE.z,
    yaw: FACING.east,
    width: GARDEN_GATE.width,
    style: 'bamboo',
  });

  addHaystack(world, { x: -15.6, z: -40.4 });
  addShed(world, { x: -16.5, z: -36.8, yaw: FACING.east });
  addBananaPlant(world, { x: -13.6, z: -36.1, yaw: 0.4, scale: BANANA, solid: true });
  addBananaPlant(world, { x: -17.5, z: -41.2, yaw: 2.6, scale: BANANA, solid: true });
  addClayJar(world, { x: -14.7, z: -35.6, lid: false });
}
