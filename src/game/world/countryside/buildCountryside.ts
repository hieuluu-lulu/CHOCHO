import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { addBambooBridge } from '../kit/bambooBridge';
import { addBambooClump } from '../kit/bamboo';
import { addBrickKiln } from '../kit/brickKiln';
import { addBrickStack, addHuskHeap } from '../kit/brickYard';
import { addClayJar, addDryingTray, addHaystack } from '../kit/farmyard';
import { addFieldHut } from '../kit/fieldHut';
import { addScarecrow } from '../kit/fieldProps';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addShadeTree, addTree } from '../kit/plants';
import { addKiteStand } from '../kit/kiteStand';
import { addStoneBench } from '../kit/props';
import { addReeds } from '../kit/riverside';
import { addSeedlingBed } from '../kit/seedlingBed';
import { addShed } from '../kit/sheds';
import { addShrine } from '../kit/shrine';
import { addSignpost } from '../kit/signs';
import { seal } from '../neighborhood/barriers';
import { addCompound, addFence, type CompoundOptions } from '../neighborhood/compounds';
import { addHarvest } from '../neighborhood/harvest';
import { FACING, MARKET, MEADOW, ROAD } from '../neighborhood/layout';
import { CANAL_LEVEL } from '../terrain/Channel';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { contains } from '../paddy/paddyPlots';
import { DOG_YARD_GROUNDS } from './dogYardLayout';
import { EAST_CANAL, PLANK_BRIDGE } from './eastLayout';
import { COUNTRY_LANDSCAPE } from './fields';
import { PASTURE_KITES } from './isletLayout';
import { GARDEN_HUT } from './gardenLayout';
import { onLand } from './onLand';
import {
  BRIDGE,
  COUNTRY,
  CROSS_CANAL,
  FARMS,
  KILN_YARD,
  LOOP_EAST,
  LOOP_WEST,
  MOUND,
  PLANTING_PLOT,
} from './layout';
import { GROVE } from './groveLayout';
import { BAY } from './seaLayout';

const land = COUNTRY_LANDSCAPE;

/** Every way out is closed: along the river, and along the canals. */
export function buildCountryEdge(world: WorldBuilder): void {
  const { west, east, north } = COUNTRY;
  const south = MEADOW.north - 0.5;
  const bank = { from: GROVE.minZ, to: south };
  seal(
    world,
    { x: west + 0.4, z: (bank.from + bank.to) / 2, sizeX: 0.4, sizeZ: bank.to - bank.from },
    -1,
  );
  // In the north-west the land goes on beyond the canal, to the wood of the egrets.
  const { minX, maxX, minZ } = GROVE;
  seal(world, { x: (maxX + east) / 2, z: north + 0.2, sizeX: east - maxX, sizeZ: 0.4 }, -1);
  seal(world, { x: maxX - 0.2, z: (minZ + north) / 2, sizeX: 0.4, sizeZ: north - minZ + 0.4 }, -1);
  seal(world, { x: (minX + maxX) / 2, z: minZ + 0.2, sizeX: maxX - minX, sizeZ: 0.4 }, -1);
  // In the east the land goes on to the sea, but only along the bay.
  seal(world, { x: east, z: (north + BAY.north) / 2, sizeX: 0.4, sizeZ: BAY.north - north }, -1);
  addSignpost(world, {
    x: LOOP_WEST + 3.6,
    z: 3.5,
    yaw: FACING.south,
    arms: [
      { text: 'ĐÊ', towards: 'left' },
      { text: 'RUỘNG RAU', towards: 'left' },
    ],
  });
  addSignpost(world, {
    x: LOOP_EAST + 3.6,
    z: 3.5,
    yaw: FACING.south,
    arms: [{ text: 'XÓM ĐỒNG', towards: 'left' }],
  });

  // Reeds along the river, at the foot of the dyke, and in the canals.
  for (let z = -48; z > minZ; z -= 5.5) {
    addReeds(world, { x: west - 0.6 - (Math.abs(z) % 3) * 0.3, z, count: 7, spread: 0.8 });
  }
  for (let z = CROSS_CANAL.south - 3; z > north; z -= 11) {
    if (Math.abs(z - BRIDGE.z) < 6) continue;
    addReeds(world, { x: CROSS_CANAL.west + 0.8, y: CANAL_LEVEL, z, count: 5, spread: 0.4 });
    addReeds(world, { x: CROSS_CANAL.east - 0.8, y: CANAL_LEVEL, z: z - 5, count: 5, spread: 0.4 });
  }
}

/** The bamboo bridge, with a clump of bamboo and a tree at its ends. */
export function buildBridge(world: WorldBuilder): void {
  addBambooBridge(world, { ...BRIDGE });
  addBambooClump(world, { x: 53.4, z: -139.2 });
  addBambooClump(world, { x: 51.2, z: -138.4, scale: 0.9 });
  addBambooClump(world, { x: 62.8, z: -128.6 });
  addTree(world, { x: 63.6, z: -138.8, scale: 1.6, solid: true });
}

/** Two brick kilns in their yard, with bricks fresh and fired, husks to burn and a shed. */
export function buildKiln(world: WorldBuilder): void {
  world.within({ y: 0.2 }, () => {
    addBrickKiln(world, { x: -29.5, z: -164.6, yaw: FACING.south });
    addBrickKiln(world, { x: -20.6, z: -166, yaw: FACING.south });
    addHuskHeap(world, { x: -24.8, z: -161.4, radius: 1.9 });
    addHuskHeap(world, { x: -16.2, z: -163.4 });
    for (const [x, z, yaw, tall] of [
      [-33.8, -157.2, 0, false],
      [-33.8, -159.4, 0, false],
      [-31, -157.2, 0, false],
      [-12.4, -157, 0, false],
      [-12.4, -159.2, 0, true],
      [-9.6, -157, 0, false],
      [-34.4, -168.6, Math.PI / 2, true],
      [-25.2, -169.4, 0, true],
    ] as const) {
      addBrickStack(world, { x, z, yaw, tall });
    }
    addShed(world, { x: -11, z: -164.8, yaw: FACING.west, roof: 'tile' });
    addClayJar(world, { x: -13.4, z: -167.2, lid: false });
    addBananaPlant(world, { x: -9.4, z: -169, yaw: 1, scale: 1.7, solid: true });
    addArecaPalm(world, { x: KILN_YARD.minX + 1.4, z: -155.4, height: 7.2 });
  });
  addSignpost(world, {
    x: -7,
    z: -154.6,
    yaw: FACING.south,
    arms: [
      { text: 'LÒ GẠCH', towards: 'left' },
      { text: 'CẦU TRE', towards: 'right' },
    ],
  });
}

const FARM_FRONT = 98.4;
const farm = (z: number, options: Pick<CompoundOptions, 'gate' | 'house' | 'furnish' | 'fence'>) =>
  ({ x: FARM_FRONT, z, yaw: FACING.east, width: 11.6, ...options }) as const;

/** The three farms of xóm Đồng along the way, each with its yard open to it. */
export const DONG_FARMS: readonly CompoundOptions[] = [
  farm(-70.4, {
    fence: 'hedge',
    gate: { offset: 1.5, width: 2.6, style: 'bamboo' },
    house: { model: 'ruong', width: 8.4, wall: PALETTE.sunlitCream, yard: 6 },
    furnish(world) {
      addHaystack(world, { x: -3.8, z: 2.6, scale: 0.85 });
      addDryingTray(world, { x: 3.6, z: 4, load: 'rice' });
      addDryingTray(world, { x: 1.7, z: 4.8, yaw: 1, load: 'rice' });
    },
  }),
  farm(-82.4, {
    fence: 'bamboo',
    gate: { offset: 0, width: 3.4, style: 'bamboo' },
    house: { model: 'la', side: -1, width: 7.6, wall: PALETTE.earthWall, yard: 7 },
    furnish(world) {
      addClayJar(world, { x: -4.6, z: 5.8 });
      addClayJar(world, { x: -4.7, z: 4.7, lid: false });
      addArecaPalm(world, { x: 4.6, z: 1.6, height: 7 });
      addArecaPalm(world, { x: 4.8, z: 3.4, yaw: 2, height: 6.2 });
    },
  }),
  farm(-94.4, {
    fence: 'hedge',
    gate: { offset: -1.5, width: 2.6, style: 'bamboo' },
    house: { model: 'chu-l', width: 8, wall: PALETTE.wallBlue, paint: 'brown', yard: 5.6 },
    furnish(world) {
      addBananaPlant(world, { x: 4.6, z: 2, yaw: 0.6, scale: 1.7, solid: true });
      addBananaPlant(world, { x: 4.4, z: 4.2, yaw: 2.6, scale: 1.5, solid: true });
      addDryingTray(world, { x: -3.8, z: 4, load: 'chili' });
    },
  }),
];

export function buildFarms(world: WorldBuilder): void {
  world.within({ y: 0.2 }, () => {
    for (const compound of DONG_FARMS) addCompound(world, compound);
    // Hedges between the farms, and round their backs.
    const back = FARMS.minX + 1;
    for (const z of [-64.6, -76.4, -88.4, -100.2]) {
      addFence(world, 'hedge', back, z, FARM_FRONT - 0.5, z);
    }
    addFence(world, 'hedge', back, -100.2, back, -64.6);
    // Across the way: a byre, hay for the buffaloes, and shade.
    addShed(world, { x: 109, z: -88.6, yaw: FACING.west, width: 4.4 });
    addHaystack(world, { x: 109.2, z: -82.6 });
    addTree(world, { x: 108.6, z: -72.4, scale: 1.8, solid: true });
    addStoneBench(world, { x: 107.2, z: -75.2, yaw: FACING.west });
    addBananaPlant(world, { x: 110.4, z: -95.4, yaw: 1.7, scale: 1.7, solid: true });
  });
}

/** The pasture by the canal, with the tree under which the herd boys sit. */
export function buildPasture(world: WorldBuilder): void {
  addTree(world, { x: 69.2, z: -109.4, scale: 2.1, solid: true });
  addStoneBench(world, { x: 71.6, z: -111, yaw: FACING.east });
  addHaystack(world, { x: 90.4, z: -107.2 });
  addBambooClump(world, { x: 66.2, z: -121.6 });
  addKiteStand(world, { ...PASTURE_KITES, yaw: FACING.west });
}

/** The lonely banyan on its mound, with a shrine in its shade and a seat with a view. */
export function buildMound(world: WorldBuilder): void {
  world.within({ y: MOUND.height }, () => {
    addShadeTree(world, { x: MOUND.x, z: MOUND.z, banyan: true });
    addShrine(world, { x: MOUND.x - 3.1, z: MOUND.z + 0.6, yaw: FACING.east });
    addStoneBench(world, { x: MOUND.x + 2.6, z: MOUND.z + 2.4, yaw: FACING.east });
  });
}

/** Huts in the fields, scarecrows, and the plot that waits for its rice: what one rides past. */
export function buildFieldLife(world: WorldBuilder): void {
  addSeedlingBed(world, PLANTING_PLOT);
  addHarvest(world, (line) => line.minZ < ROAD.north);
  const at = (x: number, z: number, build: (origin: Offset) => void): void => {
    onLand(world, { x, z }, () => {
      build({ x, z });
    });
  };
  at(GARDEN_HUT.x, GARDEN_HUT.z, (spot) => {
    addFieldHut(world, { ...spot, yaw: FACING.west });
  });
  at(26.6, -146.6, (spot) => {
    addFieldHut(world, { ...spot, yaw: FACING.south });
  });
  at(107.6, -26.4, (spot) => {
    addFieldHut(world, { ...spot, yaw: FACING.west });
  });
  for (const [x, z, yaw] of [
    [-42.6, -72.4, 0.4],
    [13.4, -72, 1.4],
    [36.4, -126.4, 2.6],
    [108, -52, 4.2],
    [-38, -139, 0.9],
  ] as const) {
    at(x, z, (spot) => {
      addScarecrow(world, { ...spot, yaw });
    });
  }
}

/** Fixes which tree stands where along the way. */
const TREE_SEED = 77;
/** A tree stands this far from the edge of a way, one about every so many meters. */
const TREE_OFFSET = 1.1;
const TREE_EVERY = 13;
/** Where no tree is wanted: farms, the bridge, the kiln's yard, and where a way meets the road. */
const NO_TREES: readonly (readonly [x: number, z: number, radius: number])[] = [
  [BRIDGE.x, BRIDGE.z, 9],
  [102, -82, 21],
  [-21, -154, 16],
  [MOUND.x, MOUND.z, 11],
  [LOOP_WEST, 3, 9],
  [LOOP_EAST, 3, 9],
  [0, -47, 5],
  // The garden has trees of its own, where they do not take the sun from the vegetables.
  [LOOP_WEST, -11, 13],
  [LOOP_WEST, -33, 15],
  [107.6, -26.4, 4],
  [PLANK_BRIDGE.x, PLANK_BRIDGE.z, 9],
  [157.6, 3, 9],
  [237.6, 3, 9],
  // In front of the pagoda's gate.
  [156, -53, 9],
  // Across the middle path from the yard of ông Cửu, which is to be seen from there.
  [4.6, -70.5, 6],
  // Behind the huts of the fair, where children wait with their lanterns.
  [-54.1, 22, 4],
];

/**
 * Trees along the ways, on the one side and the other: spreading ones, palms, bananas and clumps
 * of bamboo. The high dyke is left open for the view. `part` splits them into what is seen
 * together.
 */
export function buildWaysideTrees(world: WorldBuilder, part: WaysidePart): void {
  const random = createRandom(TREE_SEED);
  land.plan.ways.forEach(({ width }, index) => {
    const stations = land.stations[index] ?? [];
    let gone = 0;
    let side = 1;
    stations.forEach((station, at) => {
      const before = stations[at - 1];
      if (before) gone += Math.hypot(station.x - before.x, station.z - before.z);
      if (gone < TREE_EVERY || station.y > 0.6) return;
      gone = random() * 4;
      side = random() < 0.75 ? -side : side;
      const [kind, size, yaw] = [random(), random(), random() * Math.PI * 2];
      const reach = side * (width / 2 + TREE_OFFSET);
      const x = station.x - station.alongZ * reach;
      const z = station.z + station.alongX * reach;
      if (partOf(x) !== part || !hasRoom(x, z)) return;
      world.within({ y: Math.min(land.heightAt(x, z), 0) }, () => {
        if (kind < 0.42) addTree(world, { x, z, yaw, scale: 1.5 + size * 0.4, solid: true });
        else if (kind < 0.66) addArecaPalm(world, { x, z, yaw, height: 5.8 + size * 1.8 });
        else if (kind < 0.84) addBananaPlant(world, { x, z, yaw, scale: 1.7, solid: true });
        else addBambooClump(world, { x, z, yaw, scale: 0.8 + size * 0.25 });
      });
    });
  });
}

export const WAYSIDE_PARTS = ['west', 'middle', 'east', 'lake-west', 'lake-east'] as const;
type WaysidePart = (typeof WAYSIDE_PARTS)[number];

function partOf(x: number): WaysidePart {
  if (x < -16) return 'west';
  if (x < MARKET.west + 14) return 'middle';
  if (x < EAST_CANAL.east) return 'east';
  return x < 185 ? 'lake-west' : 'lake-east';
}

function hasRoom(x: number, z: number): boolean {
  // Among the bamboo in the north nothing else grows.
  if (z < COUNTRY.north) return false;
  // Ông Cửu has trees of his own, and before his gate one wants to see something.
  if (contains(DOG_YARD_GROUNDS, x, z)) return false;
  if (NO_TREES.some(([atX, atZ, radius]) => Math.hypot(x - atX, z - atZ) < radius)) return false;
  for (const [dx, dz] of [
    [0.9, 0],
    [-0.9, 0],
    [0, 0.9],
    [0, -0.9],
  ] as const) {
    if (land.isOnWay(x + dx, z + dz)) return false;
  }
  return true;
}
