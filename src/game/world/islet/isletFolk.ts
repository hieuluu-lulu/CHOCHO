import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { FEAST_TABLE } from '../../../data/feast';
import { FEAST_HOUSE, STREET } from '../countryside/isletLayout';
import { seatedAt, sellerAt, stroller } from '../neighborhood/crowds';
import { FACING } from '../neighborhood/layout';
import { NORTH_WHARF, SOUTH_WHARF } from '../countryside/riverLayout';
import { giftSeller, GIFT_STALLS } from '../neighborhood/giftStalls';
import { ON_SQUARE, SQUARE_VENDORS } from './buildStreet';
import { FEAST_ALTAR, FEAST_KITCHEN, FEAST_SPEAKER, FREE_STOOLS, stoolAt } from './feastPlan';
import { PAVEMENT_TABLES, SHOPS } from './shops';

/**
 * The people of the islet: the market in the street and its square, the feast, the lanes and the
 * wharves. The market is easy-going: somebody in sight wherever one looks, and the street to oneself
 * for the most part (D-163, D-164).
 */

const GATE = FEAST_HOUSE.x;

/** Shops where the goods leave no room on the one side of the door. */
const OTHER_SIDE: readonly number[] = [1043, 1050];

/**
 * Whoever keeps a shop stands in front of its goods, except for every third, who is at the back;
 * at one in eight somebody is choosing.
 */
const keepers = (part: 'east' | 'west', seed: number): FolkPlacement[] =>
  SHOPS.filter(
    ({ x, side }) => side !== 'square' && (part === 'east' ? x > GATE : x <= GATE),
  ).flatMap(({ x, side, width }, index): FolkPlacement[] => {
    const inwards = side === 'north' ? 1 : -1;
    const front = side === 'north' ? STREET.minZ : STREET.maxZ;
    const right = (index % 2 === 1) !== OTHER_SIDE.includes(seed + index);
    const keeper: FolkPlacement = {
      task: 'sell',
      x: x + width * 0.3 * (right ? 1 : -1),
      z: front + inwards * 0.42,
      yaw: side === 'north' ? FACING.south : FACING.north,
      seed: seed + index,
    };
    const customer: FolkPlacement = {
      task: 'chat',
      x: keeper.x + (right ? -0.35 : 0.35),
      z: front + inwards * 1.62,
      yaw: side === 'north' ? FACING.north : FACING.south,
      seed: seed + 20 + index,
      hold: index % 4 === 0 ? 'basket' : 'bag',
    };
    // In front of a noodle shop the tables take the room of whoever would stand there.
    if (index % 3 === 2) return [];
    const tables = PAVEMENT_TABLES.some((table) => Math.abs(table.x - x) < width / 2);
    return tables || index % 8 !== 0 ? [keeper] : [keeper, customer];
  });

/** Two at a table, and three tables in four wait for somebody. */
const diners = (part: 'east' | 'west', seed: number): FolkPlacement[] =>
  PAVEMENT_TABLES.filter(({ x }) => (part === 'east' ? x > GATE : x <= GATE)).flatMap(
    (table, index) =>
      index % 4 !== 0
        ? []
        : [index % 4, (index + 2) % 4].map((side, number) =>
            seatedAt(table, side, seed + index * 3 + number, { old: (index + number) % 4 === 0 }),
          ),
  );

const guests = (tables: readonly number[], seed: number): FolkPlacement[] =>
  tables.flatMap((table) =>
    Array.from({ length: FEAST_TABLE.stools }, (_, place): FolkPlacement | null => {
      const free = FREE_STOOLS.some((stool) => stool.table === table && stool.place === place);
      if (free || (table * 5 + place * 3) % 11 === 4) return null;
      const child = (table + place * 2) % 7 === 3;
      return {
        task: 'sit',
        ...stoolAt(table, place),
        seed: seed + table * 6 + place,
        seat: FEAST_TABLE.seat,
        child,
        old: !child && (table + place) % 4 === 1,
        hat: 'none',
      };
    }).filter((guest) => guest !== null),
  );

const along = (
  seed: number,
  from: number,
  to: number,
  z: number,
  more: Partial<FolkPlacement> = {},
): FolkPlacement =>
  stroller(
    seed,
    [
      [from, z],
      [to, z + 0.3],
    ],
    { back: true, ...more },
  );

export const ISLET_FOLK: readonly FolkGroup[] = [
  {
    id: 'islet-square',
    people: [
      ...SQUARE_VENDORS.slice(0, ON_SQUARE).map((vendor, index) => sellerAt(vendor, 900 + index)),
      giftSeller(GIFT_STALLS.islet, 908),
    ],
  },
  {
    id: 'islet-square-walkers',
    people: [
      stroller(
        931,
        [
          [-189.6, 9.4],
          [-189.4, 0],
          [-189.2, -9.6],
        ],
        { back: true, hold: 'basket', hat: 'leaf' },
      ),
      stroller(
        934,
        [
          [-183.4, 6.4],
          [-208, 6.2],
        ],
        { back: true, task: 'carry', hat: 'leaf' },
      ),
    ],
  },
  { id: 'islet-shops-east', people: [...keepers('east', 940), ...diners('east', 1000)] },
  { id: 'islet-shops-west', people: [...keepers('west', 1040), ...diners('west', 1100)] },
  {
    id: 'islet-street-walkers',
    people: [
      along(1140, -199, -226, 5.1, { hold: 'bag' }),
      along(1146, -256, -220, 6.1, { task: 'carry', hat: 'leaf' }),
      // Down one lane, along the back and up another.
      stroller(1150, [
        [-210, 5.6],
        [-210, -35.6],
        [-244, -35.8],
        [-244, 5.4],
      ]),
      stroller(
        1151,
        [
          [-244, 7],
          [-244, 22.4],
          [-210, 22.6],
          [-210, 7],
        ],
        { hold: 'basket' },
      ),
    ],
  },
  { id: 'islet-feast-west', late: true, people: guests([0, 1, 4, 5], 1200) },
  { id: 'islet-feast-east', late: true, people: guests([2, 3, 6, 7], 1200) },
  {
    id: 'islet-feast-hosts',
    late: true,
    people: [
      // Out of the kitchen with one tray after another, round the tables and back.
      stroller(
        1260,
        [
          [-219.6, -22.6],
          [-226.4, -20.9],
          [-226.4, -9.6],
          [-227.4, -9.6],
          [-227.4, -20.9],
        ],
        { task: 'serve', hat: 'none' },
      ),
      stroller(
        1261,
        [
          [-220.6, -21.4],
          [-220.9, -15],
          [-226.2, -14.8],
          [-220.8, -14.6],
        ],
        { task: 'serve', hat: 'scarf' },
      ),
      {
        task: 'cook',
        x: FEAST_KITCHEN.x + 1.5,
        z: FEAST_KITCHEN.z - 0.85,
        yaw: FACING.south,
        seed: 1262,
        old: true,
      },
      {
        task: 'cook',
        x: FEAST_KITCHEN.x + 0.4,
        z: FEAST_KITCHEN.z - 0.85,
        yaw: FACING.south,
        seed: 1263,
        hat: 'scarf',
      },
      {
        task: 'sing',
        x: FEAST_SPEAKER.x + 1.3,
        z: FEAST_SPEAKER.z + 0.5,
        yaw: FACING.south - 0.3,
        seed: 1264,
        hat: 'none',
      },
      // Nobody can keep still to a tune like that: an old man, and a child beside him.
      { task: 'dance', x: -232.2, z: -20.3, yaw: -2.5, seed: 1270, old: true, hat: 'none' },
      { task: 'dance', x: -233.7, z: -19.6, yaw: 2.4, seed: 1271, child: true },
      // The host greets whoever comes in; an old couple stands by the altar.
      { task: 'chat', x: -225.3, z: -6.3, yaw: FACING.south + 0.4, seed: 1265, hat: 'none' },
      {
        task: 'chat',
        x: FEAST_ALTAR.x + 2.9,
        z: FEAST_ALTAR.z + 1.2,
        yaw: 1.9,
        seed: 1266,
        old: true,
      },
      {
        task: 'chat',
        x: FEAST_ALTAR.x + 1.9,
        z: FEAST_ALTAR.z + 1.5,
        yaw: -1.4,
        seed: 1267,
        old: true,
      },
      stroller(
        1268,
        [
          [-236, -6.4],
          [-230, -6.6],
          [-228.6, -8],
          [-234, -7.4],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        1269,
        [
          [-230.4, -6.4],
          [-236.2, -6.8],
          [-233, -7.8],
          [-228.4, -7.6],
        ],
        { task: 'play', child: true },
      ),
    ],
  },
  {
    id: 'islet-north',
    people: [
      along(1300, -268, -236, -36.4, { hold: 'basket' }),
      along(1301, -206, -234, -35, { old: true }),
      { task: 'sweep', x: -249, z: -40.6, yaw: 0.6, seed: 1302, old: true },
      { task: 'chat', x: -237.6, z: -39.8, yaw: -1.2, seed: 1303 },
      { task: 'chat', x: -236.4, z: -39.6, yaw: 1.8, seed: 1304 },
      { task: 'sweep', x: -222.6, z: -39.8, yaw: -0.4, seed: 1305 },
      stroller(
        1306,
        [
          [-213, -40],
          [-208, -39.6],
          [-208, -41],
          [-213, -41],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        1307,
        [
          [-208.4, -40.8],
          [-213.4, -40.6],
          [-212.8, -39.4],
          [-208, -39.4],
        ],
        { task: 'play', child: true },
      ),
    ],
  },
  {
    id: 'islet-south',
    people: [
      along(1320, -266, -230, 22.2, { hold: 'bag' }),
      along(1321, -200, -228, 23, { task: 'carry', hat: 'leaf' }),
      { task: 'sweep', x: -247.4, z: 26, yaw: 2.6, seed: 1322 },
      { task: 'chat', x: -234.6, z: 25.9, yaw: -1.4, seed: 1323, old: true },
      { task: 'chat', x: -233.4, z: 26, yaw: 1.7, seed: 1324, old: true },
      ...SQUARE_VENDORS.slice(ON_SQUARE).map((vendor, index) => sellerAt(vendor, 1330 + index)),
      { task: 'chat', x: -268.4, z: 9.4, yaw: FACING.south, seed: 1333, hold: 'basket' },
    ],
  },
  {
    // At the wharves: somebody who counts what the boats bring, and somebody who carries it off.
    id: 'islet-wharves',
    people: [
      {
        task: 'chat',
        x: NORTH_WHARF.x + NORTH_WHARF.reach + 1.7,
        z: NORTH_WHARF.z + 0.9,
        yaw: FACING.east,
        seed: 1350,
        hold: 'basket',
        hat: 'leaf',
      },
      stroller(
        1351,
        [
          [SOUTH_WHARF.x + SOUTH_WHARF.reach + 1.1, SOUTH_WHARF.z + 0.5],
          [SOUTH_WHARF.x + 0.4, SOUTH_WHARF.z + 0.4],
          [-187, SOUTH_WHARF.z],
          [-190.4, 17],
        ],
        { back: true, task: 'carry', hat: 'leaf' },
      ),
      {
        task: 'chat',
        x: SOUTH_WHARF.x + SOUTH_WHARF.reach + 1.7,
        z: SOUTH_WHARF.z - 1.2,
        yaw: FACING.east,
        seed: 1352,
        hat: 'leaf',
      },
    ],
  },
];
