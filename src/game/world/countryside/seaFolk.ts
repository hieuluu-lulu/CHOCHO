import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { JUMP_DECK } from '../kit/divingJetty';
import { stroller } from '../neighborhood/crowds';
import { FACING } from '../neighborhood/layout';
import { VOLLEY_POSTS } from '../sea/volley';
import {
  BEACH_CHAIRS,
  BEACH_HUTS,
  COAST,
  COCONUT_STALL,
  LOOKOUT,
  RING_LENDER,
  SANDCASTLE,
  SEA_JETTY,
} from './seaLayout';

/** The canvas of a deckchair hangs this high where one sits. */
const CANVAS = 0.36;

const lounger = (chair: number, side: number, seed: number, old = false): FolkPlacement => {
  const at = BEACH_CHAIRS[chair] ?? BEACH_CHAIRS[0];
  return {
    task: 'lounge',
    x: at.x + 0.3,
    z: at.z + side * 0.95,
    yaw: FACING.east,
    seed,
    seat: CANVAS,
    hat: old ? 'cap' : 'none',
    old,
  };
};

const digger = (dx: number, dz: number, seed: number): FolkPlacement => ({
  task: 'play',
  x: SANDCASTLE.x + dx,
  z: SANDCASTLE.z + dz,
  yaw: Math.atan2(dx, dz),
  seed,
  child: true,
});

/** So far out in the sea, and so far along the shore. */
type Bath = readonly [out: number, z: number];
const inSea = ([out, z]: Bath): readonly [x: number, z: number] => [COAST.shoreAt(z) + out, z];

/** A child up to the waist in the water, splashing whoever is in front of it. */
const splasher = (bath: Bath, yaw: number, seed: number): FolkPlacement => {
  const [x, z] = inSea(bath);
  return { task: 'splash', x, z, yaw, seed, child: true, hat: 'none' };
};
/** A child that drifts in a swim ring. */
const drifter = (bath: Bath, yaw: number, seed: number): FolkPlacement => {
  const [x, z] = inSea(bath);
  return { task: 'float', x, z, yaw, seed, child: true, hat: 'none' };
};
/** Out and round and back in deep water. */
const swimmer = (seed: number, way: readonly [Bath, ...Bath[]]): FolkPlacement => {
  const [first, ...others] = way;
  const [x, z] = inSea(first);
  const route = [first, ...others].map(inSea);
  return { task: 'swim', x, z, yaw: FACING.east, seed, route, hat: 'none' };
};
const chatting = (
  [x, z]: readonly [number, number],
  yaw: number,
  seed: number,
  more: Partial<FolkPlacement> = {},
): FolkPlacement => ({ task: 'chat', x, z, yaw, seed, hat: 'none', hold: 'none', ...more });

/** Who is at the beach: on the sand, in the water, at the jetty and round the net. */
export const SEA_FOLK: readonly FolkGroup[] = [
  {
    id: 'beach-bathers',
    people: [
      {
        task: 'sell',
        x: COCONUT_STALL.x - 0.35,
        z: COCONUT_STALL.z,
        yaw: FACING.east,
        seed: 1801,
        hat: 'leaf',
      },
      lounger(0, -1, 1802),
      lounger(1, 1, 1803, true),
      lounger(2, -1, 1804),
      digger(-1.05, 0.1, 1805),
      digger(0.3, -1.1, 1806),
      chatting([285.4, -7.4], -0.98, 1807),
      chatting([286.3, -8], Math.PI - 0.98, 1808),
    ],
  },
  {
    id: 'beach-walkers',
    people: [
      stroller(
        1811,
        [
          [285.6, -14],
          [286.4, -34],
          [287, -52],
          [288.6, -66],
        ],
        { back: true, hat: 'leaf' },
      ),
      stroller(
        1815,
        [
          [283.4, -46],
          [283.4, -30],
          [284.4, -9],
          [285, 4],
        ],
        { back: true, child: true },
      ),
    ],
  },
  {
    id: 'sea-north',
    people: [
      splasher([6.6, -17.4], FACING.south, 1831),
      splasher([6.8, -15.9], FACING.north, 1832),
      splasher([5.6, -16.4], FACING.east + 0.4, 1833),
      chatting(inSea([4.2, -13.2]), 0.5, 1834),
      drifter([13.5, -9.6], 0.8, 1835),
      drifter([14.8, -11.4], 2.4, 1836),
      swimmer(1837, [
        [16, -24],
        [27, -20],
        [29, -4],
        [18, 1],
      ]),
      swimmer(1838, [
        [22, -34],
        [31, -30],
        [26, -12],
      ]),
    ],
  },
  {
    id: 'sea-jetty',
    people: [
      {
        task: 'sit',
        x: LOOKOUT.x - 0.06,
        z: LOOKOUT.z,
        yaw: FACING.east,
        seed: 1841,
        seat: 1.5,
        hat: 'cap',
        hold: 'none',
      },
      {
        task: 'sell',
        ...RING_LENDER,
        yaw: FACING.east,
        seed: 1842,
        hat: 'leaf',
      },
      chatting([BEACH_HUTS.x + 2.1, BEACH_HUTS.z + 0.9], FACING.north, 1843),
      chatting([BEACH_HUTS.x + 2.1, BEACH_HUTS.z - 0.3], FACING.south, 1844),
      lounger(3, 1, 1845),
      lounger(4, -1, 1846, true),
      swimmer(1849, [
        [15, 33],
        [26, 36],
        [27, 47],
        [15, 46],
      ]),
      drifter([14.4, 14.6], -0.6, 1850),
    ],
  },
  {
    // They dare each other to jump; in a storm they have to find the way back along the planks.
    id: 'jetty-divers',
    level: JUMP_DECK,
    people: [
      chatting([SEA_JETTY.x + 21.6, SEA_JETTY.z + 0.8], FACING.north + 0.5, 1847, { child: true }),
      chatting([SEA_JETTY.x + 21.8, SEA_JETTY.z - 0.6], FACING.south + 0.4, 1848, { child: true }),
    ],
  },
  {
    id: 'beach-south',
    people: [
      ...VOLLEY_POSTS.map(({ x, z, yaw }, index): FolkPlacement => ({
        task: 'volley',
        x,
        z,
        yaw,
        seed: 1860 + index,
        hat: 'none',
      })),
      lounger(5, -1, 1865),
      lounger(6, 1, 1866),
      splasher([6.4, 57], FACING.south + 0.3, 1867),
      splasher([6.6, 58.5], FACING.north, 1868),
      stroller(
        1869,
        [
          [287.4, 44],
          [288, 66],
          [286.6, 88],
          [284.4, 108],
        ],
        { back: true },
      ),
    ],
  },
];
