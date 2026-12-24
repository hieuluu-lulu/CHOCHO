import type { FolkGroup, FolkHold, FolkPlacement } from '../../../data/folk';
import type { VendorGoods } from '../kit/streetLife';
import { seatedAt, sellerAt, stroller } from './crowds';
import { FACING } from './layout';

/** Vendors who sell from the ground, along the main aisle: they open towards the aisle. */
export const STREET_VENDORS: readonly {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly goods: VendorGoods;
  readonly color: string;
}[] = [
  { x: 61, z: -4.6, yaw: FACING.east, goods: 'flowers', color: '#D8432F' },
  { x: 61, z: -7.6, yaw: FACING.east, goods: 'greens', color: '#2F9E8F' },
  { x: 61, z: -12.3, yaw: FACING.east, goods: 'eggs', color: '#F2B632' },
  { x: 69, z: -4.8, yaw: FACING.west, goods: 'bread', color: '#E86F9A' },
  { x: 69, z: -7.8, yaw: FACING.west, goods: 'fruit', color: '#4C82C4' },
  { x: 69, z: -12.3, yaw: FACING.west, goods: 'fish', color: '#D8432F' },
];

/** Low tables where one has tea and something to eat. */
export const MARKET_TABLES: readonly {
  readonly x: number;
  readonly z: number;
  readonly color: string;
}[] = [
  { x: 72.2, z: -3, color: '#D8432F' },
  { x: 52.6, z: -2.9, color: '#4C82C4' },
];

/** How far behind the middle of a stall whoever sells there stands. */
const BEHIND = 0.4;
/** How far in front of it the customers stand. */
const BEFORE = 1.85;
const [NORTH_ROW, SOUTH_ROW] = [-13.4, -6.4];

/** Behind a stall of the northern row, which opens towards the south; and of the southern one. */
const north = (x: number, seed: number, hold: FolkHold = 'none'): FolkPlacement => ({
  task: 'sell',
  x: x - 0.35,
  z: NORTH_ROW - BEHIND,
  yaw: FACING.south,
  seed,
  hold,
});
const south = (x: number, seed: number, hold: FolkHold = 'none'): FolkPlacement => ({
  task: 'sell',
  x: x + 0.35,
  z: SOUTH_ROW + BEHIND,
  yaw: FACING.north,
  seed,
  hold,
});
/** Customers look over what lies on the table, and talk about its price. */
const customer = (x: number, row: 'north' | 'south', seed: number): FolkPlacement => ({
  task: 'chat',
  x,
  z: row === 'north' ? NORTH_ROW + BEFORE : SOUTH_ROW - BEFORE,
  yaw: row === 'north' ? FACING.north : FACING.south,
  seed,
  hold: seed % 2 === 0 ? 'basket' : 'bag',
});
const vendor = (index: number, seed: number): FolkPlacement =>
  sellerAt(STREET_VENDORS[index], seed);
const guest = (table: number, side: number, seed: number, old = false): FolkPlacement =>
  seatedAt(MARKET_TABLES[table], side, seed, { old });

/**
 * Market day: somebody behind every stall, customers in front of them, vendors on the ground,
 * neighbours at the tea tables, and a stream of people with bags and baskets between them all.
 */
export const MARKET_FOLK: readonly FolkGroup[] = [
  {
    id: 'market-west',
    people: [
      north(53, 101),
      north(57.5, 102),
      south(50, 103, 'fan'),
      south(55.5, 104),
      customer(49.4, 'north', 105),
      customer(53.6, 'north', 106),
      customer(52.6, 'north', 107),
      customer(57.2, 'north', 108),
      customer(50.6, 'south', 109),
      customer(55, 'south', 110),
      customer(56.1, 'south', 111),
      vendor(0, 112),
      vendor(1, 113),
      vendor(2, 114),
      guest(1, 0, 115, true),
      guest(1, 1, 116),
      guest(1, 2, 117, true),
    ],
  },
  {
    id: 'market-east',
    people: [
      north(72.5, 121),
      north(77, 122, 'fan'),
      north(81.5, 123),
      south(75, 124),
      customer(72, 'north', 125),
      customer(76.4, 'north', 126),
      customer(77.6, 'north', 127),
      customer(81.2, 'north', 128),
      customer(82.3, 'north', 129),
      customer(75.6, 'south', 130),
      vendor(3, 131),
      vendor(4, 132),
      vendor(5, 133),
      guest(0, 0, 134),
      guest(0, 1, 135, true),
      guest(0, 3, 136),
    ],
  },
  {
    id: 'market-walkers',
    people: [
      stroller(
        141,
        [
          [46.4, -10.4],
          [63.4, -10.5],
          [83.6, -10.3],
          [83.6, -9.2],
          [64, -9.1],
          [46.6, -9.3],
        ],
        { hold: 'basket' },
      ),
      stroller(
        142,
        [
          [80, -9.3],
          [47.4, -9.6],
          [47.4, -10.9],
          [80, -10.8],
        ],
        { hold: 'bag' },
      ),
      stroller(
        143,
        [
          [66.4, -2],
          [66.6, -16.2],
          [63.6, -16.4],
          [63.4, -2.2],
        ],
        { hold: 'basket', hat: 'leaf' },
      ),
      stroller(
        144,
        [
          [63.9, -16.8],
          [64, -1.6],
          [65.9, -1.6],
          [65.8, -16.8],
        ],
        { old: true },
      ),
      stroller(
        145,
        [
          [65, -15.6],
          [65.2, -9.8],
          [72, -9.7],
          [84, -9.8],
          [84, -10.9],
          [65.4, -10.9],
        ],
        { hold: 'bag' },
      ),
      stroller(146, [
        [64.6, -2.6],
        [64.7, -9.9],
        [55, -10],
        [46.2, -10],
        [46.2, -9],
        [64.2, -9.3],
      ]),
      // Two with a pole across the shoulder, on their way in and out.
      stroller(
        147,
        [
          [64.9, -1.4],
          [64.9, -9.4],
          [58, -9.9],
          [47, -9.9],
        ],
        { task: 'carry', hold: 'pole', back: true, hat: 'leaf' },
      ),
      stroller(
        148,
        [
          [65.6, -17],
          [65.6, -10],
          [74, -10.2],
          [84.4, -10.2],
        ],
        { task: 'carry', hold: 'pole', back: true, hat: 'leaf' },
      ),
      // Children play catch round the people's legs.
      stroller(
        149,
        [
          [63.2, -8.6],
          [66.8, -8.8],
          [66.9, -11.4],
          [63.1, -11.3],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        150,
        [
          [66.8, -11.8],
          [62.9, -11.7],
          [63, -8.2],
          [67, -8.4],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        151,
        [
          [62.9, -2.4],
          [67.2, -2.6],
          [67.1, -5.8],
          [63, -5.6],
        ],
        { task: 'play', child: true },
      ),
      { task: 'chat', x: 66.9, z: -15.4, yaw: 1.2, seed: 152, old: true },
      { task: 'chat', x: 65.95, z: -15.1, yaw: -1.9, seed: 153, hold: 'basket' },
    ],
  },
  {
    id: 'market-aisle',
    people: [
      // They look over what the vendors have on their mats.
      { task: 'chat', x: 62.7, z: -4.3, yaw: FACING.west, seed: 161, hold: 'basket' },
      { task: 'chat', x: 62.8, z: -7.3, yaw: FACING.west, seed: 162, old: true },
      { task: 'chat', x: 62.7, z: -12.6, yaw: FACING.west, seed: 163, hold: 'bag' },
      { task: 'chat', x: 67.3, z: -4.4, yaw: FACING.east, seed: 164, child: true },
      { task: 'chat', x: 67.2, z: -5.3, yaw: FACING.east, seed: 165, hold: 'basket' },
      { task: 'chat', x: 67.2, z: -7.9, yaw: FACING.east, seed: 166 },
      { task: 'chat', x: 67.3, z: -12.1, yaw: FACING.east, seed: 167, hold: 'basket' },
      stroller(
        168,
        [
          [64.2, -16.9],
          [64.1, -10.3],
          [58.6, -10.2],
          [47.2, -10.2],
        ],
        { hold: 'bag', back: true },
      ),
      stroller(
        169,
        [
          [66.1, -1.3],
          [66, -9.6],
          [73, -9.4],
          [84.2, -9.4],
        ],
        { hold: 'basket', back: true },
      ),
      stroller(
        170,
        [
          [65.3, -1.2],
          [65.4, -17.1],
        ],
        { back: true },
      ),
    ],
  },
];
