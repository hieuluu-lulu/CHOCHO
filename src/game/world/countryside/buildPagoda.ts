import { PALETTE } from '../../../data/palette';
import { addAltar, addCushion, addWoodenFish } from '../kit/altar';
import { addBambooClump } from '../kit/bamboo';
import { addBodhiTree } from '../kit/bodhiTree';
import { addGuanyin } from '../kit/guanyin';
import { addCommunalHouse } from '../kit/communalHouse';
import { addStele } from '../kit/festival';
import { addMainHall, MAIN_HALL } from '../kit/mainHall';
import { addOldBanyan } from '../kit/oldBanyan';
import { addPagodaTower, addTripleGate, TRIPLE_GATE_HALF } from '../kit/pagoda';
import {
  addBonsai,
  addBuddhistFlag,
  addGreatBurner,
  addLotusJar,
  addStoneLantern,
} from '../kit/pagodaYard';
import { addArecaPalm } from '../kit/palms';
import { addTree } from '../kit/plants';
import { addLotusPond, WATER_LEVEL } from '../kit/pond';
import { addStoneBench } from '../kit/props';
import { addStreetVendor, lump } from '../kit/streetLife';
import { addFence } from '../neighborhood/compounds';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { PAGODA } from './eastLayout';
import { onLand } from './onLand';
import {
  BANYAN,
  BODHI,
  BURNER,
  CHANTER,
  CUSHIONS,
  GUANYIN_POND,
  HALL_SPOT,
  PAGODA_GATE,
  PAGODA_LEVEL,
  PAGODA_MIDDLE,
  PAGODA_VENDORS,
  PRAYER_CUSHION,
} from './pagodaLayout';

/** The great hall with everything in it, and the burner in front of its steps. */
export function buildPagodaHall(world: WorldBuilder): void {
  world.within({ y: PAGODA_LEVEL }, () => {
    world.within({ ...HALL_SPOT, yaw: FACING.east }, () => {
      addMainHall(world, {});
      addAltar(world);
    });
    world.place({ y: MAIN_HALL.floor }, (prop) => {
      addCushion(prop, PRAYER_CUSHION, '#D9A03A');
      for (const spot of CUSHIONS) addCushion(prop, spot);
      addCushion(prop, CHANTER, '#A8552F');
      // The monk faces the altar; what he knocks on lies in front of him.
      addWoodenFish(prop, { x: CHANTER.x - 0.62, y: 0, z: CHANTER.z });
    });
    addGreatBurner(world, { ...BURNER });
    for (const side of [-1, 1]) {
      addLotusJar(world, { x: 135.8, z: PAGODA_MIDDLE + side * 6.1, yaw: side });
      addBonsai(world, { x: 135.7, z: PAGODA_MIDDLE + side * 7.7, yaw: FACING.east });
      addStoneLantern(world, { x: 142.4, z: PAGODA_MIDDLE + side * 2.6 });
      addStoneLantern(world, { x: 146.4, z: PAGODA_MIDDLE + side * 2.6 });
    }
  });
}

/** The wall and the gate, the tower, the two old trees, the Lady in her pond and the monks' house. */
export function buildPagodaGarden(world: WorldBuilder): void {
  const { minX, maxX, minZ, maxZ } = PAGODA;
  const inset = 0.8;
  const [west, east, north, south] = [minX + inset, maxX - inset, minZ + inset, maxZ - inset];
  world.within({ y: PAGODA_LEVEL }, () => {
    addTripleGate(world, { ...PAGODA_GATE, yaw: FACING.east, name: 'CHÙA SEN' });
    addFence(world, 'brick', east, north, east, PAGODA_MIDDLE - TRIPLE_GATE_HALF);
    addFence(world, 'brick', east, PAGODA_MIDDLE + TRIPLE_GATE_HALF, east, south);
    addFence(world, 'brick', west, north, east, north);
    addFence(world, 'brick', west, south, east, south);
    addFence(world, 'brick', west, north, west, south);

    addPagodaTower(world, { x: 126, z: -70.6 });
    addBodhiTree(world, { ...BODHI, yaw: 2.73 });
    addOldBanyan(world, { ...BANYAN, yaw: 0.9 });
    addCommunalHouse(world, { x: 127.2, z: -33.6, yaw: FACING.north });
    addGuanyinPond(world);
    addStele(world, { x: 134.4, z: -66.4, yaw: FACING.south });

    for (const side of [-1, 1]) {
      addBuddhistFlag(world, { x: 134.2, z: PAGODA_MIDDLE + side * 9.9, yaw: FACING.east });
    }
    for (const [x, z, height] of [
      [137.6, -71.2, 6.6],
      [141.2, -74.4, 7],
      [135.4, -31, 6.6],
      [138.8, -29.9, 7],
    ] as const)
      addArecaPalm(world, { x, z, yaw: x, height });
    addBambooClump(world, { x: 121.4, z: -76 });
    addBambooClump(world, { x: 131.6, z: -75.6, scale: 0.9 });
    addTree(world, { x: 148.4, z: -32, scale: 1.6, solid: true });
    addTree(world, { x: 148.2, z: -74.6, scale: 1.7, solid: true });
    addStoneBench(world, { x: 136, z: -40.6, yaw: FACING.east });
    addStoneBench(world, { x: 147.4, z: -37.4, yaw: FACING.west });
    addStoneBench(world, { x: 139.8, z: -63.4, yaw: FACING.east });
  });
  for (const { goods, color, ...at } of PAGODA_VENDORS)
    onLand(world, at, () => {
      addStreetVendor(world, { ...at, goods, color });
    });
}

/** Quan Âm in white on a rock in the middle of a lotus pond, looking over the court. */
function addGuanyinPond(world: WorldBuilder): void {
  const { x, z, halfX, halfZ } = GUANYIN_POND;
  addLotusPond(world, {
    x,
    z,
    sizeX: halfX * 2,
    sizeZ: halfZ * 2,
    seed: 77,
    clear: [{ x, z, radius: 1.5 }],
  });
  world.place({ x, z }, (prop) => {
    for (const [dx, dz, size] of [
      [0, 0, 0.95],
      [0.62, -0.36, 0.52],
      [-0.66, -0.2, 0.56],
      [0.2, 0.62, 0.5],
      [-0.3, -0.66, 0.4],
    ] as const)
      prop.shape(lump(size, size * 0.62, size), dx === 0 ? PALETTE.stone : PALETTE.concrete, {
        x: dx,
        y: WATER_LEVEL,
        z: dz,
      });
    addGuanyin(prop, { y: 0.62, z: 0 });
  });
}
