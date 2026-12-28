import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { addBambooClump } from '../kit/bamboo';
import { addBambooBridge } from '../kit/bambooBridge';
import { addBananaPlant } from '../kit/banana';
import { addBasketStack, addCanePile, addStrips, addTrayRow } from '../kit/basketWork';
import { addBirdHut } from '../kit/birdHut';
import { addCountryHouse } from '../kit/countryHouse';
import { addClayJar } from '../kit/farmyard';
import { addLotusField } from '../kit/lotusField';
import { addArecaPalm } from '../kit/palms';
import { addStoneBench } from '../kit/props';
import { addReeds } from '../kit/riverside';
import { addRoostTree } from '../kit/roostTree';
import { addShed } from '../kit/sheds';
import { addSignpost } from '../kit/signs';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { COUNTRY_LANDSCAPE } from './fields';
import {
  acrossPond,
  BIRD_HUT,
  GROVE,
  GROVE_BRIDGE,
  GROVE_POND,
  GROVE_WALK,
  ROOST_ISLET,
  ROOST_TREES,
  WEAVERS_YARD,
} from './groveLayout';
import { onLand } from './onLand';

const land = COUNTRY_LANDSCAPE;
/** Fixes where every clump of bamboo stands. */
const GROVE_SEED = 7300;
/** The clumps stand about this far apart; every so often one is missing. */
const SPACING = 4.1;
const MISSING = 0.16;
/** Room left between them and a way, the shore of the pond, and the yard. */
const ROOM = { way: 1.25, pond: 1.17, yard: 1.4 } as const;

export const GROVE_PARTS = ['west', 'north', 'south', 'east'] as const;
type GrovePart = (typeof GROVE_PARTS)[number];

function partOf(x: number, z: number): GrovePart {
  if (x < -36) return 'west';
  if (x > 11) return 'east';
  return z < (GROVE_POND.minZ + GROVE_POND.maxZ) / 2 ? 'north' : 'south';
}

/** Whether bamboo has room at a spot: on level ground, off every way and out of the view. */
function isWood(x: number, z: number): boolean {
  const { minX, maxX, minZ, maxZ } = WEAVERS_YARD;
  const { yard } = ROOM;
  if (x > minX - yard && x < maxX + yard && z > minZ - yard && z < maxZ + yard) return false;
  if (acrossPond(x, z) < ROOM.pond || land.distanceToWay(x, z) < ROOM.way) return false;
  const height = land.heightAt(x, z);
  return height > -0.02 && height < 0.3;
}

/** Rừng tre: the wood of bamboo between the dyke, the pond and the canals. */
export function buildGroveWood(world: WorldBuilder, part: GrovePart): void {
  const random = createRandom(GROVE_SEED);
  const { minX, maxX, minZ, maxZ } = GROVE;
  const row = SPACING * 0.87;
  for (let line = 0; minZ + 1.6 + line * row < maxZ - 1; line += 1)
    for (let at = minX + 1.6 + (line % 2) * (SPACING / 2); at < maxX - 1; at += SPACING) {
      const x = at + (random() - 0.5) * 1.5;
      const z = minZ + 1.6 + line * row + (random() - 0.5) * 1.5;
      const [size, yaw, gone] = [random(), random() * Math.PI * 2, random() < MISSING];
      if (gone || partOf(x, z) !== part || !isWood(x, z)) continue;
      onLand(world, { x, z }, () => {
        addBambooClump(world, { x, z, yaw, scale: 0.98 + size * 0.42 });
      });
    }
}

/** The way there: signs where it leaves the way round, and the bridge on the way back. */
export function buildGroveWays(world: WorldBuilder): void {
  addBambooBridge(world, { ...GROVE_BRIDGE, yaw: Math.PI / 2 });
  for (const [x, z, yaw, towards] of [
    // On the dyke, for whoever comes up from the south; and at the loop, before the bridge.
    [-69.9, -143.4, FACING.south, 'left'],
    [17.6, -147.6, FACING.south, 'right'],
  ] as const)
    onLand(world, { x, z }, () => {
      addSignpost(world, { x, z, yaw, arms: [{ text: 'VƯỜN CÒ', towards }] });
    });
  for (let x = GROVE.minX + 14; x < GROVE.maxX; x += 7.5) {
    if (Math.abs(x - GROVE_BRIDGE.x) > 5)
      addReeds(world, { x, z: GROVE.maxZ + 0.5, count: 6, spread: 0.6 });
    addReeds(world, { x: x + 3, z: GROVE.minZ - 0.5, count: 6, spread: 0.6 });
  }
  for (let z = GROVE.minZ + 5; z < GROVE.maxZ; z += 8)
    addReeds(world, { x: GROVE.maxX + 0.5, z, count: 6, spread: 0.6 });
}

/** The pond: the islet with its trees, the walk and the hut, lotus and reeds. */
export function buildEgretPond(world: WorldBuilder): void {
  for (const tree of ROOST_TREES)
    world.within({ y: ROOST_ISLET.height }, () => {
      addRoostTree(world, tree);
    });
  addBambooBridge(world, { ...GROVE_WALK, yaw: Math.PI / 2, rail: 0.8 });
  // Its rail looks out on the islet.
  addBirdHut(world, { ...BIRD_HUT, yaw: FACING.south });

  // Lotus towards both ends, and open water all round the islet and in front of the hut.
  addLotusField(world, GROVE_POND, 240, (x, z) => {
    const [dx, dz] = [Math.abs(x - ROOST_ISLET.x), z - ROOST_ISLET.z];
    return dx > 11 && !(dx < 14 && dz < 0);
  });
  const { minX, maxX, minZ, maxZ } = GROVE_POND;
  const [x, z, halfX, halfZ] = [
    (minX + maxX) / 2,
    (minZ + maxZ) / 2,
    (maxX - minX) / 2,
    (maxZ - minZ) / 2,
  ];
  const stands = 24;
  for (let index = 0; index < stands; index += 1) {
    const angle = (index / stands) * Math.PI * 2 + (index % 3) * 0.06;
    const [atX, atZ] = [x + Math.cos(angle) * (halfX - 0.4), z + Math.sin(angle) * (halfZ - 0.4)];
    if (Math.abs(atX - GROVE_WALK.x) < 4 && atZ < z) continue;
    addReeds(world, { x: atX, z: atZ, count: 6 + (index % 3) * 2, spread: 0.75 });
  }
  for (const [atX, atZ, yaw] of [
    [-17.4, -223.2, FACING.south],
    [-8.4, -222.8, FACING.south],
    [-22, -183.4, FACING.north],
  ] as const)
    addStoneBench(world, { x: atX, z: atZ, yaw });
}

/** Where the weavers sit on their stools, and which way they look. */
export const WEAVERS = [
  { x: 27.4, z: -207.2, yaw: FACING.west + 0.35 },
  { x: 27.2, z: -209.6, yaw: FACING.west - 0.3 },
  { x: 28.6, z: -211.4, yaw: FACING.west - 0.7 },
] as const;
/** Height of a stool. */
export const STOOL = 0.26;
/** The weavers' house behind them. */
export const WEAVER_HOUSE = { x: 33.4, z: -208.6, yaw: FACING.west } as const;

/** The basket weavers beside the way: house and shed, canes, strips, and what is ready. */
export function buildWeavers(world: WorldBuilder): void {
  world.within({ y: 0.2 }, () => {
    addCountryHouse(world, { ...WEAVER_HOUSE, model: 'la', width: 8, wall: PALETTE.earthWall });
    addShed(world, { x: 28.6, z: -214.8, yaw: FACING.south, width: 3.4 });
    addCanePile(world, { x: 28.4, z: -202.4 });
    addBasketStack(world, { x: 25.6, z: -204.8, count: 6 });
    addBasketStack(world, { x: 26.5, z: -204.5, count: 4, radius: 0.42 });
    addBasketStack(world, { x: 25.7, z: -212.4, count: 5, radius: 0.32 });
    addTrayRow(world, { x: 26, z: -213.4, yaw: FACING.north });
    addClayJar(world, { x: 30.6, z: -204 });
    addClayJar(world, { x: 30.7, z: -203, lid: false });
    addArecaPalm(world, { x: 36.4, z: -202, height: 7.2 });
    addArecaPalm(world, { x: 35, z: -201.8, yaw: 2, height: 6.4 });
    addBananaPlant(world, { x: 36.2, z: -216, yaw: 1, scale: 1.7, solid: true });
    addBananaPlant(world, { x: 34, z: -216.2, yaw: 2.4, scale: 1.5, solid: true });
    WEAVERS.forEach(({ x, z, yaw }, index) => {
      world.place({ x, z, yaw }, (prop) => {
        // The stool is under whoever sits on it, and in nobody else's way.
        prop.box(PALETTE.wood, 0.34, 0.04, 0.26, { y: STOOL - 0.04, z: 0.06 }, 'wood');
        for (const side of [-0.13, 0.13])
          prop.box(PALETTE.woodDark, 0.04, STOOL - 0.04, 0.22, { x: side, z: 0.06 }, 'wood');
        addStrips(prop, GROVE_SEED + index, { x: 0.75, z: -0.2 });
      });
    });
  });
  addSignpost(world, {
    x: 22.6,
    z: -199.4,
    yaw: FACING.west,
    arms: [{ text: 'ĐAN RỔ', towards: 'left' }],
  });
}
