import type { FolkGroup, FolkHold, FolkPlacement } from '../../../data/folk';
import { COUNTERS } from '../kit/marketHall';
import type { VendorGoods } from '../kit/streetLife';
import { seatedAt, sellerAt, stroller } from './crowds';
import { FACING } from './layout';

/** Vendors on the square in front of the hall. */
export const HALL_VENDORS: readonly {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly goods: VendorGoods;
  readonly color: string;
}[] = [
  { x: 60.4, z: 14.6, yaw: FACING.east, goods: 'fruit', color: '#F2B632' },
  { x: 60.4, z: 17.8, yaw: FACING.east, goods: 'greens', color: '#D8432F' },
  { x: 69.6, z: 14.6, yaw: FACING.west, goods: 'flowers', color: '#2F9E8F' },
  { x: 69.6, z: 17.8, yaw: FACING.west, goods: 'eggs', color: '#4C82C4' },
];
/** Tables of whoever sells noodles, under the trees. */
export const HALL_TABLES: readonly {
  readonly x: number;
  readonly z: number;
  readonly color: string;
}[] = [
  { x: 53.4, z: 16.4, color: '#4C82C4' },
  { x: 55.2, z: 18.6, color: '#D8432F' },
  { x: 76.2, z: 16.2, color: '#D8432F' },
  { x: 74.4, z: 18.4, color: '#4C82C4' },
];

const [HALL_X, HALL_Z] = [65, 27.2];
const STALLS = { west: 46.6, east: 83.4, z: [15.4, 19.4, 23.4, 27.4] } as const;

/** Behind the counters of the hall, and in front of them. */
const counters = (side: -1 | 1, seed: number): FolkPlacement[] =>
  COUNTERS.x.flatMap((x, index) => {
    const z = HALL_Z + side * (COUNTERS.z + 0.95);
    const front = HALL_Z + side * (COUNTERS.z - 1.05);
    const inwards = side < 0 ? FACING.south : FACING.north;
    const holds: readonly FolkHold[] = ['basket', 'bag', 'none', 'basket'];
    return [
      { task: 'sell', x: HALL_X + x + 0.3, z, yaw: inwards, seed: seed + index } as const,
      {
        task: 'chat',
        x: HALL_X + x - 0.7 + (index % 3) * 0.6,
        z: front,
        yaw: inwards + Math.PI,
        seed: seed + 10 + index,
        hold: holds[index] ?? 'none',
      } as const,
    ];
  });
/** A seller and a customer or two at every stall along the sides of the square. */
const stalls = (side: 'west' | 'east', seed: number): FolkPlacement[] =>
  STALLS.z.flatMap((z, index) => {
    const x = STALLS[side];
    const yaw = side === 'west' ? FACING.east : FACING.west;
    const out = side === 'west' ? 1 : -1;
    const customer = (across: number, number: number): FolkPlacement => ({
      task: 'chat',
      x: x + out * 1.85,
      z: z + across,
      yaw: yaw + Math.PI,
      seed: seed + number,
      hold: number % 2 ? 'basket' : 'bag',
    });
    return [
      { task: 'sell', x: x - out * 0.4, z: z + 0.3, yaw, seed: seed + index } as const,
      customer(-0.4, 10 + index),
      ...(index % 2 ? [customer(0.6, 20 + index)] : []),
    ];
  });

/** The people of the market's new quarter. */
export const MARKET_SOUTH_FOLK: readonly FolkGroup[] = [
  { id: 'hall', people: [...counters(-1, 700), ...counters(1, 730)] },
  {
    id: 'square-west',
    people: [
      ...stalls('west', 760),
      sellerAt(HALL_VENDORS[0], 790),
      sellerAt(HALL_VENDORS[1], 791),
      seatedAt(HALL_TABLES[0], 0, 792),
      seatedAt(HALL_TABLES[0], 2, 793, { old: true }),
      seatedAt(HALL_TABLES[0], 3, 794),
      seatedAt(HALL_TABLES[1], 1, 795),
      seatedAt(HALL_TABLES[1], 3, 796, { old: true }),
    ],
  },
  {
    id: 'square-east',
    people: [
      ...stalls('east', 800),
      sellerAt(HALL_VENDORS[2], 830),
      sellerAt(HALL_VENDORS[3], 831),
      seatedAt(HALL_TABLES[2], 0, 832),
      seatedAt(HALL_TABLES[2], 1, 833),
      seatedAt(HALL_TABLES[3], 2, 834, { old: true }),
      seatedAt(HALL_TABLES[3], 3, 835),
      seatedAt(HALL_TABLES[3], 0, 836),
    ],
  },
  {
    id: 'square-walkers',
    people: [
      // In through the clock tower, down the middle of the hall and out at its ends.
      stroller(
        850,
        [
          [65, 12.6],
          [65, 27.2],
          [77.9, 27.2],
          [79.4, 21.2],
          [72.4, 20.4],
          [66, 12.6],
        ],
        { hold: 'basket' },
      ),
      stroller(
        851,
        [
          [64.2, 19.4],
          [64.3, 26.8],
          [52, 26.9],
          [50.2, 19.6],
        ],
        { hold: 'bag' },
      ),
      stroller(
        852,
        [
          [66.2, 34.6],
          [66.2, 27.6],
          [52.4, 27.5],
          [50.6, 34.4],
        ],
        { hold: 'basket', hat: 'leaf' },
      ),
      stroller(
        853,
        [
          [63.4, 13.2],
          [55.8, 14.9],
          [50.2, 14.9],
          [50.2, 30.4],
          [51.6, 34.6],
          [65, 34.2],
          [64.6, 20.4],
        ],
        { hold: 'bag' },
      ),
      stroller(
        854,
        [
          [67, 12.8],
          [79.6, 13.2],
          [79.8, 30],
          [78.4, 34.4],
          [67.4, 34.2],
        ],
        { back: true },
      ),
      stroller(
        855,
        [
          [63.8, 4.8],
          [63.8, 19.4],
        ],
        { task: 'carry', hold: 'pole', hat: 'leaf', back: true },
      ),
      stroller(
        856,
        [
          [66.4, 19.2],
          [66.4, 5],
          [78, 5.2],
        ],
        { task: 'carry', hold: 'pole', hat: 'leaf', back: true },
      ),
      stroller(
        857,
        [
          [62.8, 13.6],
          [67, 13.8],
          [67.2, 17.8],
          [62.8, 17.6],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        858,
        [
          [67.3, 17.2],
          [62.7, 17],
          [62.9, 13.2],
          [67.2, 13.4],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        859,
        [
          [57.4, 34.6],
          [78, 34.9],
        ],
        { old: true, back: true },
      ),
    ],
  },
];
