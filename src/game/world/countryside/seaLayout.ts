import { FACING } from '../neighborhood/layout';
import { Coast } from '../terrain/Coast';

/**
 * The sea in the east, where the dike road ends: nearly 300 m of beach to bathe at, in a bay
 * between two heads of rock.
 *
 *       x = 250 253   256        270         ~292     304            338
 *           | canal |  dune with   |  beach    | wading | swimming    : floats, and the open sea
 *   z = -168|#######|##############|## rocks ##|########|#############:   north head
 *           |       | lighthouse   |           |        |             :
 *           |       |  palms, casuarinas,      |        |   boats     :
 *           |       |  driftwood   |  walkers  |        |  at anchor  :
 *           |       | kites        |  children |        |             :
 *     ====== dike road ==path==.   |  parasols | bathers|             :
 *           |       |  coconut stall '.________ sand    |             :
 *           |       | huts, rings  |  parasols |== jumping jetty ==   :
 *           |       |   volleyball |           |        |             :
 *   z =  120|#######|##############|## rocks ##|########|#############:   south head
 */

/** Where the bay ends in the north and in the south, and how far out one can swim. */
export const BAY = { north: -168, south: 120, swim: 46 } as const;

export const COAST = new Coast({
  foot: 255.6,
  shore: 292,
  level: 0.42,
  crest: 1.35,
  heads: [
    { z: BAY.north - 4, reach: 9 },
    { z: BAY.south + 4, reach: 8 },
  ],
  gap: { z: 4, half: 5, depth: 0.45 },
});

/** The dike road goes on through the dune as a path: its middle, and half its width at each spot. */
export const DUNE_PATH: readonly (readonly [x: number, z: number, half: number])[] = [
  [252, 5.9, 2.5],
  [260, 5.4, 2.1],
  [267, 4.2, 1.7],
  [274, 2.6, 1.6],
  [281, 1.4, 1.2],
];

/** Sand begins about here, in from the foot of the dune; grass grows on the side of the land. */
const SAND_FROM = 266;

/** How far in from the edge of the sand a spot of the coast lies; negative on the grass. */
export const intoSand = (x: number, z: number): number =>
  x - SAND_FROM - 1.6 * Math.sin(z * 0.13 + 1) - 1.1 * Math.sin(z * 0.37);

/** How far in from the edge of the path through the dune it lies; negative beside it. */
export function intoPath(x: number, z: number): number {
  let into = -Infinity;
  for (let index = 0; index + 1 < DUNE_PATH.length; index += 1) {
    const [from, to] = [DUNE_PATH[index], DUNE_PATH[index + 1]];
    if (!from || !to) continue;
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const along = ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz);
    const t = Math.min(Math.max(along, 0), 1);
    const away = Math.hypot(x - from[0] - dx * t, z - from[1] - dz * t);
    into = Math.max(into, from[2] + (to[2] - from[2]) * t - away);
  }
  return into;
}

/** Whether one walks on the sand of the beach here. */
export const isSandy = (x: number, z: number): boolean => x > COAST.plan.foot && intoSand(x, z) > 0;

/** Whether nothing grows at a spot by the sea: on the sand, on the path, and in the water. */
export const isBareCoast = (x: number, z: number): boolean =>
  x > COAST.plan.foot - 3 && Math.max(intoSand(x, z), intoPath(x, z)) > -0.2;

/** Cầu nhảy: the jetty from the wet sand out to where it is deep enough to jump in. */
export const SEA_JETTY = { x: 288.6, z: 24, length: 26, width: 2.4 } as const;
/** The kites of the beach, on its northern half where nothing else is in their way. */
export const BEACH_KITES = { x: 277, z: -40, yaw: FACING.east } as const;
/** Where they sell coconuts to drink, on top of the dune. */
export const COCONUT_STALL = { x: 272.4, z: -5.6 } as const;
/** Parasols, each between two chairs that look at the sea. */
export const BEACH_CHAIRS = [
  { x: 282.4, z: -11.5, color: '#D8432F', thatched: false },
  { x: 282.8, z: -17.6, color: '#2F86B5', thatched: false },
  { x: 282, z: -25.6, color: '#F2B632', thatched: true },
  { x: 282.6, z: 9.6, color: '#2F86B5', thatched: true },
  { x: 282.2, z: 38.4, color: '#D8432F', thatched: false },
  { x: 283, z: 45.2, color: '#F2B632', thatched: true },
  { x: 282.4, z: 52.4, color: '#2F8A6B', thatched: false },
] as const;
/** Long roofs of palm leaves behind the parasols: where the whole beach runs to when it rains. */
export const BEACH_SHELTERS = [
  { x: 277.6, z: -23.6 },
  { x: 276.2, z: 13.4 },
  { x: 277.6, z: 51.6 },
] as const;
/** On the dune at the northern end, where the beach has come to its last rocks. */
export const LIGHTHOUSE = { x: 270.4, z: BAY.north + 9.5 } as const;
/** Where one changes, and rinses off the salt. */
export const BEACH_HUTS = { x: 274, z: 31 } as const;
/** Where swim rings are lent. */
export const RING_STAND = { x: 280.6, z: 16.4 } as const;
/** Whoever lends them stands beside the rack, and looks at the sea. */
export const RING_LENDER = { x: RING_STAND.x + 0.1, z: RING_STAND.z - 2 } as const;
/** The net that they play ball over, and the high chair of whoever watches the bathers. */
export const BEACH_NET = { x: 280.4, z: 64 } as const;
export const LOOKOUT = { x: 287, z: 17.4 } as const;
export const SANDCASTLE = { x: 287, z: -21.4 } as const;
/** Fishing boats at anchor, within reach of a good swimmer: how they lie and how they are painted. */
export const SEA_BOATS = [
  { x: 330, z: -104, yaw: 0.3, hull: '#C2583A', house: '#8FC1D9' },
  { x: 326, z: -38, yaw: 0.5, hull: '#2C6FA6', house: '#3FA7A0' },
  { x: 331, z: -2, yaw: 0.24, hull: '#2F8A6B', house: '#F3E3C3' },
  { x: 329, z: 50, yaw: 0.72, hull: '#C2583A', house: '#8FC1D9' },
  { x: 327, z: 92, yaw: 0.4, hull: '#2C6FA6', house: '#F3E3C3' },
] as const;
/** The middle of the beach. */
export const BEACH = { x: 283, z: -2, radius: 9 } as const;
