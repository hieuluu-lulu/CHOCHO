import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { FEAST_TABLE } from '../../../data/feast';
import { FEAST_HOUSE, STREET } from '../countryside/isletLayout';
import { seatedAt, sellerAt, stroller } from '../neighborhood/crowds';
import { FACING } from '../neighborhood/layout';
import { MARKET_BOATS } from './buildShore';
import { SQUARE_VENDORS } from './buildStreet';
import { FEAST_ALTAR, FEAST_KITCHEN, FEAST_SPEAKER, FREE_STOOLS, stoolAt } from './feastPlan';
import { PAVEMENT_TABLES, SHOPS } from './shops';

/**
 * The people of the islet: the market in the street and its square, the feast, the lanes and the
 * boats. The market is busy, not packed: always somebody in sight, always room to walk (D-163).
 */

const GATE = FEAST_HOUSE.x;

/** Shops where the goods leave no room on the one side of the door. */
const OTHER_SIDE: readonly number[] = [1043, 1050];

/** Whoever keeps a shop stands in front of its goods; at one in three somebody is choosing. */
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
    const tables = PAVEMENT_TABLES.some((table) => Math.abs(table.x - x) < width / 2);
    return tables || index % 3 !== 0 ? [keeper] : [keeper, customer];
  });

/** Two at a table, and every third table waits for somebody. */
const diners = (part: 'east' | 'west', seed: number): FolkPlacement[] =>
  PAVEMENT_TABLES.filter(({ x }) => (part === 'east' ? x > GATE : x <= GATE)).flatMap(
    (table, index) =>
      index % 3 === 2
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
      ...SQUARE_VENDORS.slice(0, 6).map((vendor, index) => sellerAt(vendor, 900 + index)),
      { task: 'chat', x: -165.2, z: -3.2, yaw: FACING.north, seed: 910, hold: 'basket' },
      { task: 'chat', x: -157.6, z: 12.1, yaw: FACING.south, seed: 912, hold: 'basket' },
      { task: 'chat', x: -153.6, z: 9.2, yaw: 0.9, seed: 914 },
      { task: 'chat', x: -154.4, z: 8.5, yaw: 0.9 + Math.PI, seed: 915, old: true },
      { task: 'sell', x: -167.5, z: -7.4, yaw: FACING.east, seed: 916 },
    ],
  },
  {
    id: 'islet-square-walkers',
    people: [
      stroller(
        930,
        [
          [-153.6, 4.4],
          [-163, 4.2],
          [-163.6, 1.2],
          [-157.8, 0.8],
        ],
        { hold: 'bag' },
      ),
      stroller(
        931,
        [
          [-159.6, 9.4],
          [-159.4, 0],
          [-159.2, -9.6],
        ],
        { back: true, hold: 'basket', hat: 'leaf' },
      ),
      stroller(
        932,
        [
          [-157, 6.8],
          [-161, 7.4],
          [-161, 9.6],
          [-157, 9.4],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        933,
        [
          [-161.2, 9.4],
          [-157.2, 9.6],
          [-156.8, 7],
          [-160.8, 7.2],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        934,
        [
          [-153.4, 6.4],
          [-178, 6.2],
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
      along(1140, -169, -196, 5.1, { hold: 'bag' }),
      along(1141, -194, -170, 6.7, { hold: 'basket', hat: 'leaf' }),
      along(1144, -205, -234, 5.2, { hold: 'bag' }),
      along(1145, -235, -208, 6.6, { old: true }),
      along(1146, -226, -190, 6.1, { task: 'carry', hat: 'leaf' }),
      along(1147, -174, -188, 5.9, { task: 'play', child: true }),
      along(1148, -187.4, -174.6, 6.3, { task: 'play', child: true }),
      // Down one lane, along the back and up another.
      stroller(1150, [
        [-180, 5.6],
        [-180, -35.6],
        [-214, -35.8],
        [-214, 5.4],
      ]),
      stroller(
        1151,
        [
          [-214, 7],
          [-214, 22.4],
          [-180, 22.6],
          [-180, 7],
        ],
        { hold: 'basket' },
      ),
    ],
  },
  { id: 'islet-feast-west', people: guests([0, 1, 4, 5], 1200) },
  { id: 'islet-feast-east', people: guests([2, 3, 6, 7], 1200) },
  {
    id: 'islet-feast-hosts',
    people: [
      // Out of the kitchen with one tray after another, round the tables and back.
      stroller(
        1260,
        [
          [-189.6, -22.6],
          [-196.4, -20.9],
          [-196.4, -9.6],
          [-197.4, -9.6],
          [-197.4, -20.9],
        ],
        { task: 'serve', hat: 'none' },
      ),
      stroller(
        1261,
        [
          [-190.6, -21.4],
          [-190.9, -15],
          [-196.2, -14.8],
          [-190.8, -14.6],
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
      // The host greets whoever comes in; an old couple stands by the altar.
      { task: 'chat', x: -195.3, z: -6.3, yaw: FACING.south + 0.4, seed: 1265, hat: 'none' },
      {
        task: 'chat',
        x: FEAST_ALTAR.x + 1.9,
        z: FEAST_ALTAR.z + 1.2,
        yaw: 1.9,
        seed: 1266,
        old: true,
      },
      {
        task: 'chat',
        x: FEAST_ALTAR.x + 0.9,
        z: FEAST_ALTAR.z + 1.5,
        yaw: -1.4,
        seed: 1267,
        old: true,
      },
      stroller(
        1268,
        [
          [-206, -6.4],
          [-200, -6.6],
          [-198.6, -8],
          [-204, -7.4],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        1269,
        [
          [-200.4, -6.4],
          [-206.2, -6.8],
          [-203, -7.8],
          [-198.4, -7.6],
        ],
        { task: 'play', child: true },
      ),
    ],
  },
  {
    id: 'islet-north',
    people: [
      along(1300, -238, -206, -36.4, { hold: 'basket' }),
      along(1301, -176, -204, -35, { old: true }),
      { task: 'sweep', x: -219, z: -40.6, yaw: 0.6, seed: 1302, old: true },
      { task: 'chat', x: -207.6, z: -39.8, yaw: -1.2, seed: 1303 },
      { task: 'chat', x: -206.4, z: -39.6, yaw: 1.8, seed: 1304 },
      { task: 'sweep', x: -192.6, z: -39.8, yaw: -0.4, seed: 1305 },
      stroller(
        1306,
        [
          [-183, -40],
          [-178, -39.6],
          [-178, -41],
          [-183, -41],
        ],
        { task: 'play', child: true },
      ),
      stroller(
        1307,
        [
          [-178.4, -40.8],
          [-183.4, -40.6],
          [-182.8, -39.4],
          [-178, -39.4],
        ],
        { task: 'play', child: true },
      ),
    ],
  },
  {
    id: 'islet-south',
    people: [
      along(1320, -236, -200, 22.2, { hold: 'bag' }),
      along(1321, -170, -198, 23, { task: 'carry', hat: 'leaf' }),
      { task: 'sweep', x: -217.4, z: 26, yaw: 2.6, seed: 1322 },
      { task: 'chat', x: -204.6, z: 25.9, yaw: -1.4, seed: 1323, old: true },
      { task: 'chat', x: -203.4, z: 26, yaw: 1.7, seed: 1324, old: true },
      ...SQUARE_VENDORS.slice(6).map((vendor, index) => sellerAt(vendor, 1330 + index)),
      { task: 'chat', x: -238.4, z: 9.4, yaw: FACING.south, seed: 1333, hold: 'basket' },
    ],
  },
  {
    // Out on the water in the boats of the floating market: nobody gets there.
    id: 'islet-boats',
    level: 0.16,
    distant: true,
    people: MARKET_BOATS.map(({ x, z, yaw }, index): FolkPlacement => {
      const stern = 1.95;
      return {
        task: index % 3 === 2 ? 'sell' : 'row',
        x: x + Math.sin(yaw) * stern,
        z: z + Math.cos(yaw) * stern,
        yaw,
        seed: 1350 + index,
        hat: 'leaf',
      };
    }),
  },
];
