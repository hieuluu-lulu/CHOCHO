import { PALETTE } from '../../../data/palette';
import { addBambooClump } from '../kit/bamboo';
import { addBicycle } from '../kit/bicycle';
import { addClayJar, addDryingTray, addHaystack } from '../kit/farmyard';
import { addMangoTree } from '../kit/mangoTree';
import { addMarketStall, type StallGoods } from '../kit/marketStall';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addShadeTree, addTree } from '../kit/plants';
import { addBarrel, addCrate, addStoneBench } from '../kit/props';
import { addMarketArch } from '../kit/signs';
import { addBunting, addStoolTable, addStreetVendor } from '../kit/streetLife';
import { addTeaStall } from '../kit/teaStall';
import type { WorldBuilder } from '../WorldBuilder';
import { viewFence } from './barriers';
import { addFence } from './compounds';
import { MARKET_TABLES, STREET_VENDORS } from './marketFolk';
import { FACING, FENCE, MARKET, ORCHARD, ROADSIDE_FENCE, run } from './layout';

/** What the market is called: over its arch, and over its hall across the road. */
export const MARKET_NAME = 'CHỢ XÓM QUẸO';
/** The main aisle runs from the arch on the road to the orchard at the back. */
export const MARKET_AISLE = 65;
/** Width of the opening under the arch, and of the two side ways into the market. */
const ARCH_WIDTH = 5;
const ARCH_PILLAR = 0.5;
/** The low wall along the front of the market stands on this line. */
const FRONT = MARKET.south - FENCE / 2;
/** Half the gap in the fence of the orchard, at the end of that aisle. */
const ORCHARD_GAP = 2.4;

type Stall = readonly [x: number, z: number, yaw: number, awning: string, goods: StallGoods];

const NORTH_ROW = -13.4;
const SOUTH_ROW = -6.4;
/** Two rows of stalls face each other across the cross aisle, on both sides of the main one. */
const STALLS: readonly Stall[] = [
  [48.5, NORTH_ROW, FACING.south, PALETTE.plasticRed, 'fruit'],
  [53, NORTH_ROW, FACING.south, PALETTE.accentTurquoise, 'greens'],
  [57.5, NORTH_ROW, FACING.south, PALETTE.gold, 'pots'],
  [72.5, NORTH_ROW, FACING.south, PALETTE.plasticBlue, 'cloth'],
  [77, NORTH_ROW, FACING.south, '#D9478A', 'toys'],
  [81.5, NORTH_ROW, FACING.south, PALETTE.leafGreen, 'fish'],
  [50, SOUTH_ROW, FACING.north, PALETTE.gold, 'greens'],
  [55.5, SOUTH_ROW, FACING.north, '#8A5FB0', 'cloth'],
  [75, SOUTH_ROW, FACING.north, PALETTE.plasticRed, 'pots'],
  // Chú Bảy mends bicycles at the end of the row.
  [80.5, SOUTH_ROW, FACING.north, PALETTE.accentTurquoise, 'repairs'],
];

/** They stand in rows, but none of them quite in line. */
const MANGO_TREES: readonly (readonly [x: number, z: number, scale: number])[] = [
  [52.6, -24.2, 1.6],
  [58.2, -25.1, 1.7],
  [52.1, -30.2, 1.75],
  [57.9, -29.1, 1.55],
  [52.8, -35.6, 1.6],
  [71.6, -24.4, 1.7],
  [77.2, -25, 1.6],
  [72.4, -30.2, 1.6],
  [77.8, -30.6, 1.75],
  [77.1, -36, 1.65],
];

/**
 * Chợ Xóm Quẹo: the market square behind its arch on the dike road, two rows of stalls under
 * striped awnings, and at the back of it an orchard, where whoever has sold everything sits in
 * the shade.
 */
export function buildMarket(world: WorldBuilder): void {
  addEnclosure(world);
  addSquare(world);
  addOrchard(world);
  addGardens(world);
}

/** Fences that look out over the paddies on three sides, and a low wall with three ways in. */
function addEnclosure(world: WorldBuilder): void {
  const { west, east, north } = MARKET;
  viewFence(world, run(west + FENCE / 2, north, west + FENCE / 2, ROADSIDE_FENCE));
  viewFence(world, run(east - FENCE / 2, north, east - FENCE / 2, ROADSIDE_FENCE));
  viewFence(world, run(west, north - FENCE / 2, east, north - FENCE / 2));

  const arch = ARCH_WIDTH / 2 + ARCH_PILLAR;
  const ways = [
    west + FENCE,
    44,
    47,
    MARKET_AISLE - arch,
    MARKET_AISLE + arch,
    83,
    86,
    east - FENCE,
  ];
  for (let index = 0; index < ways.length; index += 2) {
    const [from, to] = [ways[index] ?? 0, ways[index + 1] ?? 0];
    addFence(world, 'brick', from, FRONT, to, FRONT);
  }
  addMarketArch(world, {
    x: MARKET_AISLE,
    z: FRONT,
    yaw: FACING.south,
    width: ARCH_WIDTH,
    text: MARKET_NAME,
  });
}

/** The stalls, the big tree, the tea stall and what stands around between them. */
function addSquare(world: WorldBuilder): void {
  for (const [x, z, yaw, awning, goods] of STALLS)
    addMarketStall(world, { x, z, yaw, awning, goods });
  for (const vendor of STREET_VENDORS) addStreetVendor(world, vendor);
  for (const table of MARKET_TABLES) addStoolTable(world, table);
  // Pennants from awning to awning, right across the aisle.
  for (const [from, to] of [
    [47, 51],
    [59, 57],
    [71, 73.5],
    [83, 79],
  ] as const)
    addBunting(world, { from: [from, 3.3, -12.4], to: [to, 3.3, -7.4] });
  addBunting(world, { from: [59, 3.4, -12.4], to: [71, 3.4, -12.4], sag: 0.7 });
  addBunting(world, { from: [57, 3.4, -7.4], to: [73.5, 3.4, -7.4], sag: 0.8 });
  addShadeTree(world, { x: 56.5, z: -3.3 });
  addTeaStall(world, { x: 76, z: -2.7, yaw: FACING.north });
  addBicycle(world, { x: 69.3, z: -1.9, color: PALETTE.plasticRed });
  addBicycle(world, { x: 70.1, z: -1.9, color: PALETTE.plasticBlue });
  // Two more wait their turn in front of the repair stall.
  addBicycle(world, { x: 82.9, z: -3.3, yaw: 0.2, color: PALETTE.accentTurquoise });
  addBicycle(world, { x: 83.7, z: -3.4, yaw: -0.15, color: PALETTE.gold });

  // Behind the stalls: what was unloaded this morning.
  addCrate(world, { x: 47.2, z: -16.6, size: 0.7 });
  addCrate(world, { x: 47.95, z: -16.7, size: 0.55, yaw: 0.3 });
  addBarrel(world, { x: 59.4, z: -16.9 });
  addClayJar(world, { x: 53.4, z: -17.5 });
  addClayJar(world, { x: 54.2, z: -17.2, lid: false });
  addClayJar(world, { x: 81.6, z: -17.3 });
  addCrate(world, { x: 72.4, z: -16.8, size: 0.8 });
  addBarrel(world, { x: 85.1, z: -13.2 });
  addDryingTray(world, { x: 85, z: -5.2, yaw: 0.4, load: 'chili' });
  addDryingTray(world, { x: 45.2, z: -4.2, yaw: 1.1, load: 'peanut' });
}

/** Rows of mango trees behind a low fence, and benches under the oldest tree of them all. */
function addOrchard(world: WorldBuilder): void {
  const front = ORCHARD.maxZ;
  addFence(world, 'bamboo', 50, front, MARKET_AISLE - ORCHARD_GAP, front);
  addFence(world, 'bamboo', MARKET_AISLE + ORCHARD_GAP, front, 80, front);
  for (const [x, z, scale] of MANGO_TREES) addMangoTree(world, { x, z, yaw: x + z, scale });
  const tree = { x: MARKET_AISLE, z: -33.4 };
  addShadeTree(world, tree);
  addStoneBench(world, { x: tree.x - 4.2, z: tree.z + 1.6, yaw: FACING.east });
  addStoneBench(world, { x: tree.x + 4.2, z: tree.z + 1.6, yaw: FACING.west });
  // What has been picked this morning goes to the stalls in front.
  addCrate(world, { x: 62.1, z: -22.2, size: 0.7, yaw: 0.2 });
  addCrate(world, { x: 61.2, z: -22, size: 0.55, yaw: 0.7 });
  addClayJar(world, { x: 69, z: -21.6 });
  addDryingTray(world, { x: 73.6, z: -26.9, yaw: 0.5, load: 'peanut' });
  addDryingTray(world, { x: 56.4, z: -32.4, yaw: 1.3, load: 'chili' });
  addBananaPlant(world, { x: 57.4, z: -38.2, yaw: 1.7, scale: 1.6, solid: true });
  addBananaPlant(world, { x: 73.6, z: -38, yaw: 3.6, scale: 1.7, solid: true });
}

/** Banana, areca and bamboo to either side of it, and a haystack in the far corner. */
function addGardens(world: WorldBuilder): void {
  addBananaPlant(world, { x: 44.6, z: -24.2, yaw: 0.4, scale: 1.6, solid: true });
  addBananaPlant(world, { x: 47.2, z: -29.6, yaw: 2.2, scale: 1.5, solid: true });
  addBananaPlant(world, { x: 44.4, z: -35.2, yaw: 4, scale: 1.7, solid: true });
  addArecaPalm(world, { x: 47.6, z: -22.4, height: 6.4 });
  addArecaPalm(world, { x: 45.4, z: -32, yaw: 2, height: 7.1 });
  addBambooClump(world, { x: 46.9, z: -37.4, scale: 0.9 });
  addClayJar(world, { x: 48.6, z: -26 });

  addHaystack(world, { x: 84.1, z: -35.4, scale: 0.9 });
  addTree(world, { x: 83.8, z: -29.6, scale: 1.6, solid: true });
  addBananaPlant(world, { x: 82.4, z: -23.2, yaw: 1.2, scale: 1.6, solid: true });
  addBananaPlant(world, { x: 85.9, z: -26.4, yaw: 3.1, scale: 1.5, solid: true });
  addArecaPalm(world, { x: 85.6, z: -21.6, yaw: 1, height: 6.8 });
  addDryingTray(world, { x: 83.6, z: -38, yaw: 0.2, load: 'rice' });
}
