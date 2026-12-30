import { addFestivalFlag } from '../kit/festival';
import { addShadeTree } from '../kit/plants';
import { addPottedPlant, addStoneBench } from '../kit/props';
import { addShophouse } from '../kit/shophouse';
import { addShrine } from '../kit/shrine';
import { addMarketArch, addSignpost } from '../kit/signs';
import { addBunting, addStoolTable, addStreetVendor, type VendorGoods } from '../kit/streetLife';
import {
  BANYAN_SQUARE,
  CROSS_LANES,
  FEAST_GATE,
  ISLET,
  ISLET_BANYAN,
  STREET,
} from '../countryside/isletLayout';
import { buildGiftStall, GIFT_STALLS } from '../neighborhood/giftStalls';
import { FACING } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import { PAVEMENT_TABLES, SHOPS } from './shops';

const MIDDLE = (STREET.minZ + STREET.maxZ) / 2;

/** So many of the vendors sit on the square where the ferry puts in. */
export const ON_SQUARE = 4;
/** Vendors on the ground of that square, and at the other end of the street. */
export const SQUARE_VENDORS: readonly {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly goods: VendorGoods;
  readonly color: string;
}[] = [
  { x: -190.6, z: -4.8, yaw: FACING.south, goods: 'fish', color: '#4C82C4' },
  { x: -187.4, z: 13.6, yaw: FACING.north, goods: 'flowers', color: '#2F9E8F' },
  { x: -187.2, z: 17, yaw: FACING.north, goods: 'eggs', color: '#F2B632' },
  { x: -191.2, z: 12.6, yaw: FACING.north, goods: 'bread', color: '#D8432F' },
  // And two under the banyan at the other end of the street.
  { x: -268.6, z: 11, yaw: FACING.north, goods: 'fruit', color: '#C9486E' },
  { x: -269.4, z: -0.6, yaw: FACING.south, goods: 'flowers', color: '#4C82C4' },
];

/** The square by the ferry: its arch, vendors and a tree to wait under. */
export function buildFerrySquare(world: WorldBuilder): void {
  buildGiftStall(world, GIFT_STALLS.islet);
  world.within({ y: ISLET.height }, () => {
    addMarketArch(world, {
      x: STREET.maxX + 0.4,
      z: MIDDLE,
      yaw: FACING.east,
      width: 6.4,
      text: 'CHỢ CỒN',
    });
    for (const vendor of SQUARE_VENDORS.slice(0, ON_SQUARE)) addStreetVendor(world, vendor);
    addShadeTree(world, { x: -194.4, z: 16 });
    addSignpost(world, {
      x: -185.6,
      z: 11.4,
      yaw: FACING.east,
      arms: [
        { text: 'ĐÁM GIỖ', towards: 'left' },
        { text: 'BẾN ĐÒ', towards: 'right' },
      ],
    });
    addFestivalFlag(world, { x: -185.4, z: -0.2 });
    addFestivalFlag(world, { x: -185.4, z: 13 });
    addBunting(world, { from: [-185.4, 4.4, -0.2], to: [-196.4, 4.4, 2.6] });
    addBunting(world, { from: [-185.4, 4.4, 13], to: [-196.4, 4.4, 9.4] });
    addStoneBench(world, { x: -185.4, z: -4.4, yaw: FACING.east });
  });
}

/** The houses of the street with their open shops, on one side of the feast's gate or the other. */
export function buildStreet(world: WorldBuilder, part: 'east' | 'west'): void {
  const here = (x: number): boolean => (part === 'east' ? x > FEAST_GATE.x : x <= FEAST_GATE.x);
  world.within({ y: ISLET.height }, () => {
    for (const shop of SHOPS) if (here(shop.x)) addShophouse(world, shop);
    for (const table of PAVEMENT_TABLES) if (here(table.x)) addStoolTable(world, table);
    // Pennants from house to house over the street.
    for (let x = STREET.minX + 5; x < STREET.maxX - 2; x += 7.4) {
      if (!here(x)) continue;
      addBunting(world, {
        from: [x, 5.1, STREET.minZ + 0.1],
        to: [x + 2.6, 5.1, STREET.maxZ - 0.1],
        sag: 0.8,
      });
    }
    for (const lane of [CROSS_LANES.east, CROSS_LANES.west]) {
      if (!here(lane)) continue;
      for (const [x, z] of [
        [lane - 2.2, STREET.minZ + 0.7],
        [lane + 2.2, STREET.maxZ - 0.7],
      ] as const)
        addPottedPlant(world, { x, z, kind: 'bush' });
    }
    if (part === 'west') addBanyanSquare(world);
  });
}

/** The old banyan at the end of the street, with its shrine and somewhere to sit. */
function addBanyanSquare(world: WorldBuilder): void {
  addShadeTree(world, { ...ISLET_BANYAN, banyan: true });
  addShrine(world, { x: ISLET_BANYAN.x - 3.2, z: ISLET_BANYAN.z, yaw: FACING.east });
  for (const vendor of SQUARE_VENDORS.slice(ON_SQUARE)) addStreetVendor(world, vendor);
  addStoneBench(world, { x: -274.4, z: BANYAN_SQUARE.maxZ - 1, yaw: FACING.north });
  addStoneBench(world, { x: -274.4, z: BANYAN_SQUARE.minZ + 1, yaw: FACING.south });
  addFestivalFlag(world, { x: -267, z: -2 });
  addFestivalFlag(world, { x: -267, z: 14 });
  for (const [x, color] of [
    // Clear of the flagpole, so that each can be ridden away.
    [-267.9, '#3F7FB5'],
    [-268.8, '#C8402F'],
    [-269.7, '#668B4B'],
  ] as const)
    world.stand({ x, z: BANYAN_SQUARE.maxZ - 0.9, yaw: 0.12, color });
}
