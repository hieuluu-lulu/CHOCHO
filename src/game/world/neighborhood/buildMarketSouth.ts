import { PALETTE } from '../../../data/palette';
import { addBicycle } from '../kit/bicycle';
import { addClayJar, addDryingTray } from '../kit/farmyard';
import { addCounter, addMarketHall, COUNTERS, MARKET_HALL } from '../kit/marketHall';
import { addMarketStall, type StallGoods } from '../kit/marketStall';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addShadeTree, addTree } from '../kit/plants';
import { addBarrel, addCrate } from '../kit/props';
import { addBunting, addStoolTable, addStreetVendor, type VendorGoods } from '../kit/streetLife';
import type { WorldBuilder } from '../WorldBuilder';
import { MARKET_NAME } from './buildMarket';
import { FACING } from './layout';
import { HALL_TABLES, HALL_VENDORS } from './marketSouthFolk';

/** The middle of the market hall, right across the road from the old market's arch. */
export const HALL = { x: 65, z: 27.2 } as const;
/** Stalls along both sides of the square, open towards its middle. */
export const SIDE_STALLS = { west: 46.6, east: 83.4, z: [15.4, 19.4, 23.4, 27.4] } as const;

const COUNTER_GOODS: readonly VendorGoods[] = [
  ...(['fish', 'fruit', 'greens', 'eggs'] as const),
  ...(['bread', 'greens', 'fruit', 'flowers'] as const),
];
const STALL_GOODS: readonly (readonly [awning: string, goods: StallGoods])[] = [
  [PALETTE.plasticRed, 'fruit'],
  [PALETTE.plasticBlue, 'cloth'],
  [PALETTE.leafGreen, 'greens'],
  ['#D9478A', 'toys'],
  [PALETTE.gold, 'pots'],
  [PALETTE.accentTurquoise, 'fish'],
  ['#8A5FB0', 'cloth'],
  [PALETTE.plasticRed, 'greens'],
];

/**
 * The market's new quarter: the hall with its counters, stalls to either side of it, vendors on
 * the square in front, and the backs of things behind it, where the carts are unloaded.
 */
export function buildMarketSouth(world: WorldBuilder): void {
  addMarketHall(world, { ...HALL, name: MARKET_NAME });
  COUNTERS.x.forEach((x, index) => {
    for (const side of [-1, 1]) {
      addCounter(world, {
        x: HALL.x + x,
        y: MARKET_HALL.floor,
        z: HALL.z + side * COUNTERS.z,
        // Both rows face the middle of the hall.
        yaw: side < 0 ? FACING.south : FACING.north,
        goods: COUNTER_GOODS[index + (side < 0 ? 0 : 4)] ?? 'fruit',
      });
    }
  });
  SIDE_STALLS.z.forEach((z, index) => {
    const [west, east] = [STALL_GOODS[index], STALL_GOODS[index + 4]];
    if (west)
      addMarketStall(world, {
        x: SIDE_STALLS.west,
        z,
        yaw: FACING.east,
        awning: west[0],
        goods: west[1],
      });
    if (east)
      addMarketStall(world, {
        x: SIDE_STALLS.east,
        z,
        yaw: FACING.west,
        awning: east[0],
        goods: east[1],
      });
  });
  for (const vendor of HALL_VENDORS) addStreetVendor(world, vendor);
  for (const table of HALL_TABLES) addStoolTable(world, table);
  // Pennants from the clock tower to both ends of the row of stalls, and across the culvert.
  for (const side of [-1, 1]) {
    const x = HALL.x + side * 2.6;
    addBunting(world, { from: [x, 5.6, 20], to: [HALL.x + side * 17, 3.2, 14.6], sag: 0.9 });
    addBunting(world, { from: [x, 5.2, 20], to: [HALL.x + side * 17, 3.2, 21.4], sag: 0.8 });
  }
  addBehind(world);
}

/** Trees for shade, and what is left of this morning's unloading. */
function addBehind(world: WorldBuilder): void {
  addShadeTree(world, { x: 48.4, z: 33.2 });
  addTree(world, { x: 82.6, z: 32.6, scale: 1.9, solid: true });
  addBananaPlant(world, { x: 45.2, z: 38.2, yaw: 0.6, scale: 1.7, solid: true });
  addBananaPlant(world, { x: 85.2, z: 37.8, yaw: 2.4, scale: 1.6, solid: true });
  addArecaPalm(world, { x: 45.4, z: 12.9, height: 6.8 });
  addArecaPalm(world, { x: 84.8, z: 12.9, yaw: 2, height: 7.2 });
  addCrate(world, { x: 56.4, z: 36.6, size: 0.8 });
  addCrate(world, { x: 57.3, z: 36.8, size: 0.6, yaw: 0.4 });
  addBarrel(world, { x: 59.2, z: 37 });
  addBarrel(world, { x: 59.9, z: 36.7 });
  addClayJar(world, { x: 70.8, z: 37 });
  addClayJar(world, { x: 71.7, z: 36.7, lid: false });
  addClayJar(world, { x: 72.4, z: 37.3 });
  addDryingTray(world, { x: 76.4, z: 36.4, yaw: 0.3, load: 'chili' });
  addDryingTray(world, { x: 63.4, z: 36.6, yaw: 1.2, load: 'peanut' });
  for (const [x, color] of [
    [52.6, PALETTE.plasticRed],
    [53.4, PALETTE.accentTurquoise],
    [54.2, PALETTE.gold],
  ] as const)
    addBicycle(world, { x, z: 12.9, yaw: 0.12, color });
}
