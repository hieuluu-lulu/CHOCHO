import type { RiverPlacement } from '../../river/RiverTraffic';
import { MEADOW } from '../neighborhood/layout';
import type { Way } from '../terrain/Way';

/**
 * The river between the village and the cồn, 94 m from the bank to the sand, and its landings.
 * North is up; the current runs south.
 *
 *   x = -180      -166                    -115                  -87    -80
 *     sand |                              | up |                      | bank
 *          |  stilt houses                | the|                      |
 *          |          .---- upriver ------| ri |                      |
 *  z = -10 |==north=| ~~~~~~~~~~~~~~~~~~~~| ver| ~~~~~~~~~~~ |==ghe===| meadow
 *          |  wharf |  market boats go over and back         | wharf  |
 *   z = 6  |==landing== ~ ~ ~ ~ ~ ferry ~ ~ ~ ~ ~ ~ ~ ~ ~ ==landing===| road
 *          |          ...and across its way, once it is past          |
 *  z = 24  |==south=| ~~~~~~~~~~~~~~~~~~~~|and |                      | paddies
 *          |  wharf '---- downriver ------|down|                      |
 */
export interface WharfPlan {
  /** Its foot on the bank. */
  readonly x: number;
  readonly z: number;
  /** How far the walk reaches out, and the length and depth of its head across it. */
  readonly reach: number;
  readonly length: number;
  readonly depth: number;
}

/** Boats lie this far off the edge of a wharf, and so far up or down from its middle. */
const OFF = 1.04;
export const BERTH = 3.6;

export const VILLAGE_WHARF: WharfPlan = {
  x: MEADOW.west,
  z: -10.4,
  reach: 4.2,
  length: 13,
  depth: 2.2,
};
export const NORTH_WHARF: WharfPlan = { x: -175, z: -9.4, reach: 6, length: 13, depth: 2.4 };
export const SOUTH_WHARF: WharfPlan = { x: -181.6, z: 24, reach: 6, length: 13, depth: 2.4 };

/** From the wharves of the cồn to the way round it. */
export const WHARF_WAYS: readonly Way[] = [
  {
    id: 'islet-wharf-north',
    width: 1.9,
    bank: 0.55,
    nodes: [
      [NORTH_WHARF.x - 0.6, NORTH_WHARF.z, 0.16],
      [-180, NORTH_WHARF.z - 0.2, 0.69],
      [-185.6, NORTH_WHARF.z - 1.8, 0.66],
    ],
  },
  {
    id: 'islet-wharf-south',
    width: 1.9,
    bank: 0.55,
    nodes: [
      [SOUTH_WHARF.x - 0.6, SOUTH_WHARF.z, 0.16],
      [-186.6, SOUTH_WHARF.z, 0.69],
      [-191.4, SOUTH_WHARF.z - 0.2, 0.66],
    ],
  },
];

/** So far out lie the boats at each of them. */
export const VILLAGE_SIDE = VILLAGE_WHARF.x - VILLAGE_WHARF.reach - VILLAGE_WHARF.depth - OFF;
export const NORTH_SIDE = NORTH_WHARF.x + NORTH_WHARF.reach + NORTH_WHARF.depth + OFF;
export const SOUTH_SIDE = SOUTH_WHARF.x + SOUTH_WHARF.reach + SOUTH_WHARF.depth + OFF;

/** The rounds that the boats go, and which boats there are. */
export const RIVER_TRAFFIC: Pick<RiverPlacement, 'routes' | 'boats'> = {
  routes: [
    {
      // Over from the village and back, north of the ferry.
      id: 'over',
      nodes: [
        { x: VILLAGE_SIDE - 3.3, z: VILLAGE_WHARF.z + 4 },
        { x: VILLAGE_SIDE - 1.2, z: VILLAGE_WHARF.z - 0.8 },
        { x: VILLAGE_SIDE, z: VILLAGE_WHARF.z - BERTH, berth: true },
        { x: VILLAGE_SIDE - 0.6, z: VILLAGE_WHARF.z - 8.6 },
        { x: -94, z: -28 },
        { x: -112, z: -35 },
        { x: -136, z: -36 },
        { x: -155, z: -33 },
        { x: -163.4, z: -25 },
        { x: NORTH_SIDE + 0.2, z: NORTH_WHARF.z - 8 },
        { x: NORTH_SIDE, z: NORTH_WHARF.z - BERTH, berth: true },
        { x: NORTH_SIDE + 2.6, z: NORTH_WHARF.z + 1.6 },
        { x: -158.4, z: -5 },
        { x: -140, z: -9.6 },
        { x: -116, z: -9.6 },
        { x: -102, z: -5.4 },
        { x: -95.4, z: -4 },
      ],
    },
    {
      // Down from upriver to the north wharf, and up again along the middle.
      id: 'upriver',
      nodes: [
        { x: -152, z: -136 },
        { x: -156, z: -110 },
        { x: -157, z: -76 },
        { x: -158.6, z: -44 },
        { x: -160.4, z: -26 },
        { x: NORTH_SIDE + 3, z: NORTH_WHARF.z - 6 },
        { x: NORTH_SIDE + 0.5, z: NORTH_WHARF.z + 0.4 },
        { x: NORTH_SIDE, z: NORTH_WHARF.z + BERTH, berth: true },
        { x: NORTH_SIDE + 1.2, z: NORTH_WHARF.z + 7.6 },
        { x: -158.6, z: 0.4 },
        { x: -150, z: -4.6 },
        { x: -143, z: -16 },
        { x: -138, z: -40 },
        { x: -134, z: -76 },
        { x: -132, z: -112 },
        { x: -134.4, z: -138 },
        { x: -139, z: -147 },
        { x: -147, z: -146.4 },
      ],
      tour: [
        { x: -158, z: -54 },
        { x: -158.6, z: -44 },
        { x: -160.4, z: -26 },
        { x: NORTH_SIDE + 3, z: NORTH_WHARF.z - 6 },
        { x: NORTH_SIDE + 0.5, z: NORTH_WHARF.z + 0.4 },
        { x: NORTH_SIDE, z: NORTH_WHARF.z + BERTH, berth: true },
        { x: NORTH_SIDE + 1.2, z: NORTH_WHARF.z + 7.6 },
        { x: -158.6, z: 0.4 },
        { x: -150, z: -4.6 },
        { x: -143, z: -16 },
        { x: -138, z: -40 },
        { x: -138.6, z: -56 },
        { x: -143.4, z: -65 },
        { x: -151.4, z: -64.6 },
      ],
    },
    {
      // Up from the south to the south wharf, and down again.
      id: 'downriver',
      nodes: [
        { x: -150, z: 128 },
        { x: -160, z: 98 },
        { x: -167, z: 66 },
        { x: SOUTH_SIDE + 3, z: 44 },
        { x: SOUTH_SIDE + 0.3, z: SOUTH_WHARF.z + 9 },
        { x: SOUTH_SIDE, z: SOUTH_WHARF.z + BERTH, berth: true },
        { x: SOUTH_SIDE + 2.8, z: SOUTH_WHARF.z - 2 },
        { x: SOUTH_SIDE + 7.6, z: SOUTH_WHARF.z - 4.4 },
        { x: -156, z: 22 },
        { x: -150, z: 34 },
        { x: -145, z: 62 },
        { x: -138, z: 96 },
        { x: -138, z: 124 },
      ],
      tour: [
        { x: -167, z: 62 },
        { x: SOUTH_SIDE + 3, z: 44 },
        { x: SOUTH_SIDE + 0.3, z: SOUTH_WHARF.z + 9 },
        { x: SOUTH_SIDE, z: SOUTH_WHARF.z + BERTH, berth: true },
        { x: SOUTH_SIDE + 2.8, z: SOUTH_WHARF.z - 2 },
        { x: SOUTH_SIDE + 7.6, z: SOUTH_WHARF.z - 4.4 },
        { x: -156, z: 22 },
        { x: -150, z: 34 },
        { x: -146.4, z: 56 },
        { x: -148, z: 69 },
        { x: -154.6, z: 76 },
        { x: -162, z: 73 },
      ],
    },
    {
      // From the south wharf to the village and back: twice across the way of the ferry.
      id: 'across',
      nodes: [
        { x: SOUTH_SIDE + 2.8, z: SOUTH_WHARF.z + 5.4 },
        { x: SOUTH_SIDE + 0.4, z: SOUTH_WHARF.z + 0.4 },
        { x: SOUTH_SIDE, z: SOUTH_WHARF.z - BERTH, berth: true },
        { x: SOUTH_SIDE + 1, z: SOUTH_WHARF.z - 6.8 },
        { x: SOUTH_SIDE + 5, z: SOUTH_WHARF.z - 8.6 },
        { x: -160, z: 17.2 },
        { x: -147, z: 23.6 },
        { x: -127, z: 28 },
        { x: -114, z: 27.4 },
        { x: -105, z: 20.6 },
        { x: -101, z: 9 },
        { x: -97, z: 1.4 },
        { x: VILLAGE_SIDE - 2.6, z: -1.4 },
        { x: VILLAGE_SIDE, z: VILLAGE_WHARF.z + BERTH, berth: true },
        { x: VILLAGE_SIDE - 3.1, z: VILLAGE_WHARF.z - 3 },
        { x: -95, z: -20 },
        { x: -106, z: -20 },
        { x: -118, z: -10 },
        { x: -127, z: 6 },
        { x: -134, z: 24 },
        { x: -146, z: 33 },
        { x: -160, z: 33 },
      ],
    },
    {
      // Under sail, up and down the middle, far out into the haze at either end.
      id: 'sailing',
      nodes: [
        { x: -103, z: -144 },
        { x: -101, z: -100 },
        { x: -104, z: -50 },
        { x: -107, z: 0 },
        { x: -104, z: 50 },
        { x: -105, z: 104 },
        { x: -109, z: 115 },
        { x: -118, z: 115 },
        { x: -122, z: 104 },
        { x: -123, z: 50 },
        { x: -122, z: 0 },
        { x: -120, z: -50 },
        { x: -118, z: -100 },
        { x: -117, z: -144 },
        { x: -113, z: -153 },
        { x: -106, z: -153 },
      ],
    },
  ],
  boats: [
    { craft: 'sail', route: 'sailing', from: 0.2, goods: 'fish', seed: 1501, guest: false },
    { craft: 'sail', route: 'sailing', from: 0.74, goods: 'greens', seed: 1502, guest: false },
    { craft: 'market', route: 'over', from: 0.07, goods: 'fruit', seed: 1503, guest: true },
    { craft: 'market', route: 'over', from: 0.6, goods: 'greens', seed: 1504, guest: false },
    { craft: 'market', route: 'across', from: 0.02, goods: 'flowers', seed: 1505, guest: false },
    { craft: 'market', route: 'across', from: 0.46, goods: 'bread', seed: 1506, guest: true },
    { craft: 'market', route: 'upriver', from: 0.34, goods: 'flowers', seed: 1507, guest: true },
    { craft: 'market', route: 'upriver', from: 0.86, goods: 'fish', seed: 1508, guest: false },
    { craft: 'market', route: 'downriver', from: 0.24, goods: 'fruit', seed: 1509, guest: false },
    { craft: 'market', route: 'downriver', from: 0.76, goods: 'greens', seed: 1510, guest: true },
  ],
};
