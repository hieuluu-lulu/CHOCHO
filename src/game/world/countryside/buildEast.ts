import { PALETTE } from '../../../data/palette';
import { addBambooClump } from '../kit/bamboo';
import { addBambooBridge } from '../kit/bambooBridge';
import { addCommunalHouse } from '../kit/communalHouse';
import { addFestivalFlag, addIncenseUrn, addStele } from '../kit/festival';
import { addFieldHut } from '../kit/fieldHut';
import { addScarecrow } from '../kit/fieldProps';
import { addLotusField } from '../kit/lotusField';
import { addPagodaTower, addPavilion, addTripleGate, TRIPLE_GATE_HALF } from '../kit/pagoda';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant, addTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addReeds } from '../kit/riverside';
import { addSignpost } from '../kit/signs';
import { addFence } from '../neighborhood/compounds';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { EAST_CANAL, HILL_TOP, LAKE, LAKE_WALK, PAGODA, PLANK_BRIDGE } from './eastLayout';
import { onLand } from './onLand';

const LAKE_MIDDLE = {
  x: (LAKE.minX + LAKE.maxX) / 2,
  z: (LAKE.minZ + LAKE.maxZ) / 2,
  halfX: (LAKE.maxX - LAKE.minX) / 2,
  halfZ: (LAKE.maxZ - LAKE.minZ) / 2,
} as const;
/** The pavilion stands at the end of the walk. */
export const LAKE_PAVILION = { x: LAKE_WALK.x, z: LAKE_WALK.z - LAKE_WALK.length - 2.9 } as const;

/** The bridge over the eastern canal, and signs where the ways leave the dike road. */
export function buildEastWays(world: WorldBuilder): void {
  addBambooBridge(world, { ...PLANK_BRIDGE });
  addBambooClump(world, { x: 110.4, z: -126.4 });
  addTree(world, { x: 119.4, z: -127, scale: 1.7, solid: true });
  addSignpost(world, {
    x: 104.4,
    z: -124,
    yaw: FACING.north,
    arms: [{ text: 'ĐỒI CHÈ', towards: 'left' }],
  });
  addSignpost(world, {
    x: 161.2,
    z: 3.5,
    yaw: FACING.south,
    arms: [
      { text: 'ĐỒI CHÈ', towards: 'left' },
      { text: 'CHÙA', towards: 'left' },
    ],
  });
  addSignpost(world, {
    x: 241.2,
    z: 3.5,
    yaw: FACING.south,
    arms: [{ text: 'ĐẦM SEN', towards: 'left' }],
  });
  for (let z = -8; z > -170; z -= 12) {
    if (Math.abs(z - PLANK_BRIDGE.z) < 6) continue;
    addReeds(world, { x: EAST_CANAL.west + 0.4, z, count: 5, spread: 0.5 });
    addReeds(world, { x: EAST_CANAL.east - 0.4, z: z - 6, count: 5, spread: 0.5 });
  }
  for (const [x, z, yaw] of [
    [146, -86, FACING.south],
    [226, -90, FACING.south],
  ] as const) {
    onLand(world, { x, z }, () => {
      addFieldHut(world, { x, z, yaw });
    });
  }
  for (const [x, z, yaw] of [
    [130, -78, 1],
    [176, -7, 2.4],
    [222, -120, 0.6],
    [146, -160, 3.4],
  ] as const) {
    onLand(world, { x, z }, () => {
      addScarecrow(world, { x, z, yaw });
    });
  }
}

/** Shade trees on the slopes, and at the top a flag that is seen from the village. */
export function buildTeaHill(world: WorldBuilder): void {
  for (const [x, z, scale] of [
    [146, -112, 1.7],
    [156, -128, 1.9],
    [178, -132, 1.8],
    [197, -122, 1.6],
    [196, -94, 1.9],
    [176, -88, 1.7],
    [214, -104, 1.8],
    [150, -92, 1.6],
  ] as const) {
    onLand(world, { x, z }, () => {
      addTree(world, { x, z, scale, solid: true });
    });
  }
  const { x, z } = HILL_TOP;
  onLand(world, HILL_TOP, () => {
    addFestivalFlag(world, { x: x + 4.6, z: z - 2.4 });
    addStoneBench(world, { x: x - 2.4, z: z - 1.4, yaw: FACING.north });
    addStoneBench(world, { x: x + 1.2, z: z - 1.4, yaw: FACING.north });
    addTree(world, { x: x - 0.6, z: z + 0.6, scale: 2, solid: true });
  });
}

/** Lotus, reeds along the shore, and the walk that leads out to the pavilion. */
export function buildLake(world: WorldBuilder): void {
  const { x, z, length, width } = LAKE_WALK;
  const middle = z - length / 2 + 0.6;
  addBambooBridge(world, {
    x,
    z: middle,
    yaw: Math.PI / 2,
    length: length + 1.2,
    width,
    top: 0.28,
    rail: 0.8,
  });
  // Its bench along the far side, over the water.
  addPavilion(world, { ...LAKE_PAVILION, yaw: Math.PI });
  addLotusField(world, LAKE, 420, (atX, atZ) => {
    const onWalk = Math.abs(atX - x) < width / 2 + 0.9 && atZ > LAKE_PAVILION.z;
    const beside = Math.max(Math.abs(atX - LAKE_PAVILION.x), Math.abs(atZ - LAKE_PAVILION.z));
    return !onWalk && beside > 3.9;
  });
  const stands = 26;
  for (let index = 0; index < stands; index += 1) {
    const angle = (index / stands) * Math.PI * 2 + (index % 3) * 0.05;
    const atX = LAKE_MIDDLE.x + Math.cos(angle) * (LAKE_MIDDLE.halfX - 0.5);
    const atZ = LAKE_MIDDLE.z + Math.sin(angle) * (LAKE_MIDDLE.halfZ - 0.5);
    if (Math.abs(atX - x) < 4 && atZ > LAKE_MIDDLE.z) continue;
    addReeds(world, { x: atX, z: atZ, count: 6 + (index % 3) * 2, spread: 0.7 });
  }
  addStoneBench(world, { x: x - 3.6, z: z + 1, yaw: FACING.south });
  addTree(world, { x: x + 4.6, z: z + 1.2, scale: 1.8, solid: true });
  addArecaPalm(world, { x: 168.6, z: -27, height: 7.4 });
  addArecaPalm(world, { x: 167.8, z: -30, yaw: 2, height: 6.4 });
  addBananaPlant(world, { x: 231.6, z: -24.6, yaw: 1, scale: 1.7, solid: true });
}

/** Chùa: hall, tower and gate in a garden behind a low wall, open towards the way by the lake. */
export function buildPagoda(world: WorldBuilder): void {
  const { minX, maxX, minZ, maxZ } = PAGODA;
  const [middle, inset] = [(minZ + maxZ) / 2, 0.8];
  world.within({ y: 0.2 }, () => {
    addTripleGate(world, { x: maxX - inset, z: middle, yaw: FACING.east });
    addCommunalHouse(world, { x: 131, z: middle, yaw: FACING.east });
    addPagodaTower(world, { x: 128.6, z: minZ + 7.4 });
    addIncenseUrn(world, { x: 139.4, z: middle, yaw: FACING.east });
    addStele(world, { x: 144.6, z: middle - 6.4, yaw: FACING.south });

    const [west, east, north, south] = [minX + inset, maxX - inset, minZ + inset, maxZ - inset];
    const gate = TRIPLE_GATE_HALF;
    addFence(world, 'brick', east, north, east, middle - gate);
    addFence(world, 'brick', east, middle + gate, east, south);
    addFence(world, 'brick', west, north, east, north);
    addFence(world, 'brick', west, south, east, south);
    addFence(world, 'brick', west, north, west, south);

    for (const [x, z, scale] of [
      [141.6, minZ + 6, 1.7],
      [144, maxZ - 5, 1.8],
      [134.6, maxZ - 5.4, 1.6],
    ] as const) {
      addTree(world, { x, z, scale, solid: true });
    }
    addArecaPalm(world, { x: 146.6, z: middle - 4, height: 6.6 });
    addArecaPalm(world, { x: 146.6, z: middle + 4, yaw: 2, height: 6.8 });
    addBambooClump(world, { x: 124, z: maxZ - 5.6 });
    addStoneBench(world, { x: 138.6, z: maxZ - 3.4, yaw: FACING.north });
    // A path of worn bricks from the gate to the steps of the hall.
    world.place({ x: 142, z: middle }, (prop) => {
      prop.box(PALETTE.wallPink, 13, 0.02, 2.2, {}, 'brick');
    });
  });
}
