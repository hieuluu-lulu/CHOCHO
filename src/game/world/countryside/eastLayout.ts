import type { Bounds } from '../../physics/CollisionWorld';
import { area, ROAD } from '../neighborhood/layout';
import type { Hollow, Rise } from '../terrain/Landscape';
import type { Way } from '../terrain/Way';

/**
 * The land beyond the eastern canal, twice as wide as the fields before it: a hill of tea to
 * climb and to fly down from, a lake of lotus with a pavilion in it, and a pagoda.
 *
 *     x = 113 116                178                       240 250
 *          | |        .-----------------------.             |
 *          | |      .'    tea hill (11 m)      '.  knolls   |
 *   loop ==bridge==/  up: round the north side   \\          |
 *          | |     \\      stand at the top       /          |
 *          | |      '.  down: the south side   .'---.       |
 *          | |        '--------.--------------'      \\      |
 *          | |  pagoda         |     .---------.      |     |
 *          | |  & tower        |    (   lotus   )     |     |
 *          | |                 |    (   lake    )     |     |
 *          | |  school         |     '---------'      |     |
 *     ================================ dike road =============
 */

/** The land ends here, at one more canal. */
export const EAST_END = 250;
/** The canal between the fields and the eastern land, and the bridge of planks across it. */
export const EAST_CANAL = { west: 112.8, east: 116 } as const;
export const PLANK_BRIDGE = { x: 114.4, z: -121.6, length: 6.6, width: 2.1, top: 0.9 } as const;

export const TEA_HILL = { x: 180, z: -112, halfX: 48, halfZ: 46, height: 11 } as const;
/**
 * The lower hills that huddle round it, each like a bowl turned upside down: tea country is never
 * one hill alone.
 */
export const TEA_KNOLLS = [
  { x: 223, z: -91, halfX: 21, halfZ: 18, height: 6.2 },
  { x: 217, z: -147, halfX: 23, halfZ: 20, height: 7.4 },
  { x: 141, z: -98, halfX: 18, halfZ: 17, height: 5.6 },
  { x: 147, z: -160, halfX: 19, halfZ: 11, height: 4.6 },
] as const;
/** The stand at the top of the hill, from which one sees as far as the haze lets one. */
export const HILL_TOP = { x: 180, z: -112 } as const;
/** The lake, an oval. */
export const LAKE: Bounds = area(170, -58, 230, -16);
/** The pavilion in the middle of the lake, at the end of its walk of planks. */
export const LAKE_WALK = { x: 200, z: -16, length: 20, width: 2 } as const;
/**
 * Decks for fishing on either side of the walk, reaching from the bank out over the lotus. At the
 * end of each stands a stool under a parasol.
 */
export const FISHING_DECK = { length: 3.8, width: 2.8, seat: 1.05, cast: 3.5 } as const;
export const LAKE_DECKS = [
  { x: 191.6, z: -16, shade: '#2F9E8F' },
  { x: 208.4, z: -16, shade: '#D8432F' },
  { x: 216.8, z: -18.6, shade: '#F2B632' },
] as const;
/** The stools on them, and the one halfway along the walk. North is -Z. */
export const LAKE_FISHING = [
  ...LAKE_DECKS.map(({ x, z }) => ({
    x,
    z: z - FISHING_DECK.length + FISHING_DECK.seat,
    yaw: 0,
    cast: FISHING_DECK.cast,
    floor: 0.24,
  })),
  {
    x: LAKE_WALK.x + 0.42,
    z: LAKE_WALK.z - LAKE_WALK.length / 2,
    yaw: -Math.PI / 2,
    cast: 4,
    floor: 0.28,
  },
];
/** The precinct of the pagoda, up to the foot of the hill; see `pagodaLayout.ts`. */
export const PAGODA: Bounds = area(118.6, -78, 151.6, -28);

const TRACK = { width: 3.4, bank: 0.55 } as const;
const HIGH = 0.25;

export const EAST_WAYS: readonly Way[] = [
  {
    // From the bend by the pasture to the bridge.
    id: 'to-hill',
    width: 3,
    bank: 0.55,
    nodes: [
      [95.6, -118.8, HIGH - 0.05],
      [102.5, -121.2, HIGH],
      [PLANK_BRIDGE.x - PLANK_BRIDGE.length / 2 + 0.1, PLANK_BRIDGE.z, PLANK_BRIDGE.top - 0.04],
    ],
  },
  {
    // Up the hill round its north side, over the top, straight down the south side, and between
    // the pagoda and the lake to the dike road.
    id: 'hill',
    ...TRACK,
    nodes: [
      [PLANK_BRIDGE.x + PLANK_BRIDGE.length / 2 - 0.1, PLANK_BRIDGE.z, PLANK_BRIDGE.top - 0.04],
      [126, -122.6, HIGH],
      [137, -129.6, 0.7],
      [148, -140, 2.1],
      [163, -147, 3.9],
      [180, -147.5, 5.4],
      [196, -141, 7.1],
      [205, -127, 8.8],
      [202, -113, 10.2],
      [190, -106.5, 11.1],
      [178, -106.5, 11.1],
      [167.5, -101, 9.6],
      [162, -90, 6.6],
      [161, -78, 3.6],
      [160, -66, 1.1],
      [159, -55, HIGH],
      [158, -40, HIGH],
      [157, -22, HIGH],
      [157.6, -7, HIGH],
      [157.6, ROAD.north + 0.4, 0],
    ],
  },
  {
    // Round the lake, between it and the hill.
    id: 'lake',
    ...TRACK,
    nodes: [
      [237.6, ROAD.north + 0.4, 0],
      [237.6, -7, HIGH],
      [239.4, -24, HIGH],
      [239, -44, HIGH],
      [233, -61, HIGH],
      [219.6, -69, HIGH],
      [203, -66.6, HIGH],
      [187, -62.6, HIGH],
      [173, -62.4, HIGH],
      [160.4, -58.4, HIGH + 0.1],
    ],
  },
];

export const EAST_RISES: readonly Rise[] = [
  { id: 'tea-hill', shape: 'round', ...TEA_HILL, run: 38, hill: true },
  ...TEA_KNOLLS.map((knoll, index): Rise => ({
    id: `tea-knoll-${String(index + 1)}`,
    shape: 'round',
    ...knoll,
    run: Math.min(knoll.halfX, knoll.halfZ) * 0.96,
    hill: true,
  })),
  {
    id: 'pagoda',
    shape: 'square',
    x: (PAGODA.minX + PAGODA.maxX) / 2,
    z: (PAGODA.minZ + PAGODA.maxZ) / 2,
    halfX: (PAGODA.maxX - PAGODA.minX) / 2,
    halfZ: (PAGODA.maxZ - PAGODA.minZ) / 2,
    height: 0.2,
    run: 0.6,
  },
];

export const EAST_HOLLOWS: readonly Hollow[] = [{ ...LAKE, round: true, depth: 0.42 }];

export const EAST_FIELDS: readonly (Bounds & {
  readonly id: string;
  readonly rows: 'x' | 'z';
})[] = [
  { id: 'far-north-west', ...area(116.6, -171.4, 182, -80), rows: 'x' },
  { id: 'far-north-east', ...area(182, -171.4, EAST_END - 0.6, -72), rows: 'z' },
  { id: 'lake-south-west', ...area(161, -14.4, 196, 2.6), rows: 'z' },
  { id: 'lake-south-east', ...area(204, -14.4, 234, 2.6), rows: 'z' },
  { id: 'far-east', ...area(241.4, -72, EAST_END - 0.6, 2.6), rows: 'x' },
];
