import type { Bounds } from '../../physics/CollisionWorld';
import { area, DITCH, MARKET_SOUTH, MEADOW, ROAD, ROAD_END } from '../neighborhood/layout';
import type { Way } from '../terrain/Way';
import type { Canal } from '../water/waterSheet';

/**
 * South of the dike road: a strip of paddies that one can wade into straight from the village
 * gate, with a path on its bunds, and the new quarter of the market across from the old one.
 *
 *   x = -80    -56            1.5            44         86          126             250
 *    =====dike road===========+=gate=========+==culvert==+============+==============
 *    ~~ ditch ~~+~~~~~~~~~~~~~+~~~~~~~~~~~~~~|           |~~~~~~~~~~~~+~~~~~~~~~~~~~~
 *         paddy |   paddies   |   paddies    |  market   |  paddies   |   paddies
 *               '--.__________+______________|   hall    |_________.--'
 *    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ canal ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
 */
export const SOUTH = { west: MEADOW.west, east: ROAD_END.east, south: 40 } as const;
/** The canal that closes it in the south. */
const CANAL = 3;
/** Up to here in the south a canal lies between the fields and the dune: the end of the bay. */
export const BEHIND_BEACH = 126;
/** The ditch runs under the road's edge here, where one crosses over to the new market. */
export const CULVERT = { west: 57, east: 73 } as const;

const HIGH = 0.25;
export const PATH = { width: 2.4, bank: 0.55 } as const;
/** Where a path crosses the ditch it is carried over a pipe, a little higher than elsewhere. */
export const HUMP = { z: (DITCH.north + DITCH.south) / 2, y: 0.34, down: 14.8 } as const;
/** The path from the gate, and the one that goes round by the fields to the market. */
export const FIELD_PATH = { x: 1.4, west: -56, east: 126 } as const;

export const SOUTH_WAYS: readonly Way[] = [
  {
    id: 'south-gate',
    ...PATH,
    nodes: [
      [FIELD_PATH.x, ROAD.south - 0.4, 0],
      [FIELD_PATH.x, HUMP.z, HUMP.y],
      [FIELD_PATH.x, HUMP.down, HIGH],
      [1, 24, HIGH],
      [1.6, 35.2, HIGH - 0.03],
    ],
  },
  {
    id: 'south-round',
    ...PATH,
    nodes: [
      [FIELD_PATH.west, ROAD.south - 0.4, 0],
      [FIELD_PATH.west, HUMP.z, HUMP.y],
      [FIELD_PATH.west, HUMP.down, HIGH],
      [-55, 27, HIGH],
      [-48, 34.4, HIGH],
      [-24, 36, HIGH],
      [1.6, 35.2, HIGH],
      [26, 36, HIGH],
      [MARKET_SOUTH.minX - 1.4, 34.6, HIGH],
      [MARKET_SOUTH.minX + 1, 34.4, 0],
    ],
  },
  {
    id: 'south-east',
    ...PATH,
    nodes: [
      [MARKET_SOUTH.maxX - 1, 34.4, 0],
      [MARKET_SOUTH.maxX + 1.4, 34.6, HIGH],
      [106, 35.6, HIGH],
      [121, 32, HIGH],
      [FIELD_PATH.east, 22, HIGH],
      [FIELD_PATH.east, HUMP.down, HIGH],
      [FIELD_PATH.east, HUMP.z, HUMP.y],
      [FIELD_PATH.east, ROAD.south - 0.4, 0],
    ],
  },
];

/** Its paddies, cut into plots like those in the north. */
export const SOUTH_FIELDS: readonly (Bounds & {
  readonly id: string;
  readonly rows: 'x' | 'z';
})[] = (
  [
    [SOUTH.west + 0.8, -0.4],
    [3.2, MARKET_SOUTH.minX - 0.6],
    [MARKET_SOUTH.maxX + 0.6, 130],
    [130, 190],
    [190, SOUTH.east - 0.8],
  ] as const
).map(([from, to], index) => ({
  id: `south-${String(index + 1)}`,
  ...area(from, DITCH.south + 0.4, to, SOUTH.south - 0.5),
  rows: 'z' as const,
}));

/**
 * The ditch along the road, with the culvert left out, the canal in the south, and the one in the
 * east that joins them, behind the dune.
 */
export const SOUTH_WATER: readonly Canal[] = [
  { ...area(SOUTH.west, DITCH.north, CULVERT.west, DITCH.south), current: -0.42 },
  { ...area(CULVERT.east, DITCH.north, SOUTH.east, DITCH.south), current: -0.42 },
  // Behind the beach, from beyond its end: it feeds all the others.
  { ...area(SOUTH.east, DITCH.north, SOUTH.east + CANAL, BEHIND_BEACH), current: -0.4 },
  { ...area(SOUTH.west, SOUTH.south, SOUTH.east, SOUTH.south + CANAL), current: -0.6 },
];
export const SOUTH_EDGE = SOUTH.south + CANAL;
