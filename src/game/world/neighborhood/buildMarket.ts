import { PALETTE } from '../../../data/palette';
import { addBambooClump } from '../kit/bamboo';
import { addBicycle } from '../kit/bicycle';
import { addCommunalHouse } from '../kit/communalHouse';
import { addCountryGate, COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { addClayJar, addDryingTray, addHaystack } from '../kit/farmyard';
import { addFestivalFlag, addIncenseUrn, addStele } from '../kit/festival';
import { addMarketStall, type StallGoods } from '../kit/marketStall';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addShadeTree, addTree } from '../kit/plants';
import { addBarrel, addCrate, addPottedPlant, addStoneBench } from '../kit/props';
import { addMarketArch } from '../kit/signs';
import { addBunting, addStoolTable, addStreetVendor } from '../kit/streetLife';
import { addTeaStall } from '../kit/teaStall';
import { addWall } from '../kit/walls';
import type { WorldBuilder } from '../WorldBuilder';
import { viewFence } from './barriers';
import { addFence } from './compounds';
import { MARKET_TABLES, STREET_VENDORS } from './marketFolk';
import { FACING, FENCE, MARKET, PRECINCT, ROADSIDE_FENCE, run } from './layout';

/** The main aisle runs from the arch on the road to the gate of the communal house. */
export const MARKET_AISLE = 65;
/** Width of the opening under the arch, and of the two side ways into the market. */
const ARCH_WIDTH = 5;
const ARCH_PILLAR = 0.5;
/** The low wall along the front of the market stands on this line. */
const FRONT = MARKET.south - FENCE / 2;
/** The communal house stands at the back of its yard, facing the gate. */
export const COMMUNAL_HOUSE = { x: MARKET_AISLE, z: -34.6 } as const;
/** In the shade of the banyan in its yard children have drawn a board for ô ăn quan. */
export const GAME_BOARD = { x: 70.8, z: -23.2, floor: 0 } as const;
const PRECINCT_WALL = 2.6;
const GATE_WIDTH = 3.2;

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

/**
 * Chợ quê and đình làng: the market square behind its arch on the dike road, two rows of stalls
 * under striped awnings, and at the back of it the walled yard of the communal house. Gardens
 * lie to either side of the yard, so that there is a way round it.
 */
export function buildMarket(world: WorldBuilder): void {
  addEnclosure(world);
  addSquare(world);
  addPrecinct(world);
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
    text: 'CHỢ',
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

/** The walled yard: gate, flag, old tree, incense burner, stele, and the hall at its back. */
function addPrecinct(world: WorldBuilder): void {
  const { west, east, north, south } = PRECINCT;
  const half = FENCE / 2;
  const wall = (x1: number, z1: number, x2: number, z2: number): void => {
    addWall(world, { ...run(x1, z1, x2, z2), height: PRECINCT_WALL });
  };
  const gate = GATE_WIDTH / 2 + COUNTRY_GATE_PILLAR;
  wall(west, south - half, MARKET_AISLE - gate, south - half);
  wall(MARKET_AISLE + gate, south - half, east, south - half);
  wall(west + half, north, west + half, south - FENCE);
  wall(east - half, north, east - half, south - FENCE);
  wall(west, north + half, east, north + half);
  addCountryGate(world, {
    x: MARKET_AISLE,
    z: south - half,
    yaw: FACING.south,
    width: GATE_WIDTH,
    style: 'tile',
  });

  addCommunalHouse(world, { ...COMMUNAL_HOUSE, yaw: FACING.south });
  addIncenseUrn(world, { x: MARKET_AISLE, z: -26.4 });
  addFestivalFlag(world, { x: 55.6, z: -23.4 });
  addShadeTree(world, { x: 74.6, z: -24.6, banyan: true });
  addStele(world, { x: 53.4, z: -30.6, yaw: FACING.south });
  addStoneBench(world, { x: 51.4, z: -26.6, yaw: FACING.east });
  addStoneBench(world, { x: 78.6, z: -30.2, yaw: FACING.west });
  for (const side of [-1, 1]) {
    addPottedPlant(world, {
      x: MARKET_AISLE + side * 7.2,
      z: -29,
      kind: side < 0 ? 'bush' : 'spiky',
    });
    addPottedPlant(world, { x: MARKET_AISLE + side * 2.3, z: -21.2, kind: 'bush' });
  }
}

/** Banana, areca and bamboo to either side of the yard, and a haystack in the far corner. */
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
