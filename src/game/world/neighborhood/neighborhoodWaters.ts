import type { FishWater } from '../../../data/fish';
import { LAKE_DECKS, LAKE_WALK } from '../countryside/eastLayout';
import { ROOST_ISLET } from '../countryside/groveLayout';
import { ISLET_LANDING } from '../countryside/isletLayout';
import { GUANYIN_POND, PAGODA_LEVEL } from '../countryside/pagodaLayout';
import { WATER_LEVEL } from '../kit/pond';
import { POND } from './buildPondBlock';
import { FISHING_JETTY, LANDING } from './buildRiverside';
import { area, MEADOW } from './layout';

const KERB = 0.3;
/** How far the washing jetty reaches in, and how wide it is. */
const JETTY = { reach: 2.1, half: 0.8 } as const;
/** The surface of river and lake. */
const OPEN_WATER = 0.04;
const [PX, PZ] = [POND.sizeX / 2 - KERB, POND.sizeZ / 2 - KERB];

/**
 * Where fish can be seen: in the village pond, on both sides of the walk over the lake, and in the
 * river in front of the jetties on either side. In the sea there are none: people bathe there.
 */
export const NEIGHBORHOOD_WATERS: readonly FishWater[] = [
  {
    id: 'pond',
    bounds: area(POND.x - PX, POND.z - PZ, POND.x + PX, POND.z + PZ),
    level: WATER_LEVEL,
    count: 22,
    closed: [
      area(POND.x - PX, POND.z - JETTY.half, POND.x - PX + JETTY.reach - KERB, POND.z + JETTY.half),
    ],
  },
  {
    // Round the rock of the Lady at the pagoda.
    id: 'pagoda',
    bounds: area(
      GUANYIN_POND.x - GUANYIN_POND.halfX + KERB,
      GUANYIN_POND.z - GUANYIN_POND.halfZ + KERB,
      GUANYIN_POND.x + GUANYIN_POND.halfX - KERB,
      GUANYIN_POND.z + GUANYIN_POND.halfZ - KERB,
    ),
    level: PAGODA_LEVEL + WATER_LEVEL,
    count: 9,
    closed: [
      area(GUANYIN_POND.x - 1.3, GUANYIN_POND.z - 1.2, GUANYIN_POND.x + 1.3, GUANYIN_POND.z + 1.2),
    ],
  },
  {
    id: 'lake',
    bounds: area(LAKE_WALK.x - 17, LAKE_WALK.z - 22, LAKE_WALK.x + 19, LAKE_WALK.z - 4.4),
    level: OPEN_WATER,
    count: 30,
    closed: [
      area(
        LAKE_WALK.x - LAKE_WALK.width / 2 - 0.2,
        LAKE_WALK.z - 22,
        LAKE_WALK.x + LAKE_WALK.width / 2 + 0.2,
        LAKE_WALK.z,
      ),
      // The decks to fish from.
      ...LAKE_DECKS.map(({ x, z }) => area(x - 1.8, z - 4.4, x + 1.8, z)),
    ],
  },
  {
    // On either side of the hut from which one watches the egrets, who live on them.
    id: 'egret-pond',
    bounds: area(ROOST_ISLET.x - 13, -214, ROOST_ISLET.x + 13, -205),
    level: OPEN_WATER,
    count: 14,
    closed: [area(ROOST_ISLET.x - 7, -214, ROOST_ISLET.x + 7, -205)],
  },
  {
    // In front of the landing of the islet; the ferry lies south of it.
    id: 'river-islet',
    bounds: area(ISLET_LANDING.x + 6.4, ISLET_LANDING.z - 11, -156, ISLET_LANDING.z + 0.9),
    level: OPEN_WATER,
    count: 16,
  },
  {
    id: 'river-village',
    bounds: area(MEADOW.west - 15, FISHING_JETTY.z - 6, MEADOW.west - 1.5, LANDING.z + 7),
    level: OPEN_WATER,
    count: 20,
    closed: [
      area(
        MEADOW.west - FISHING_JETTY.length - 0.3,
        FISHING_JETTY.z - FISHING_JETTY.width / 2 - 0.3,
        MEADOW.west,
        FISHING_JETTY.z + FISHING_JETTY.width / 2 + 0.3,
      ),
      // The landing, and the ferry beside it.
      area(MEADOW.west - 8.6, LANDING.z - 1.6, MEADOW.west, LANDING.z + 3.8),
    ],
  },
];
