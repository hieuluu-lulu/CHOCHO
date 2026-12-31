import { PALETTE } from '../../../data/palette';
import type { Bounds } from '../../physics/CollisionWorld';
import type { GroundPlan, PavedStrip, Strip } from '../createGround';
import type { LitReach } from '../createDaylight';
import type { PlantingBed } from '../createVegetation';
import { alongEdge, findPavingEdges } from '../pavingEdges';
import { COUNTRY_LANDSCAPE } from '../countryside/fields';
import { HALL_PAVING, HALL_YARD, SCHOOL, SCHOOL_PAVING } from '../countryside/civicLayout';
import { DOG_YARD_BARE, DOG_YARD_EARTH, DOG_YARD_SLABS } from '../countryside/dogYardEarth';
import { DOG_YARD_GROUNDS, DOG_YARD_VERGE } from '../countryside/dogYardLayout';
import { PAGODA } from '../countryside/eastLayout';
import { FRIENDS_EARTH, FRIENDS_GROUNDS, FRIENDS_YARDS } from '../countryside/friendsLaneLayout';
import { GARDEN_EARTH } from '../countryside/gardenLayout';
import { GROVE } from '../countryside/groveLayout';
import { HAMLET_EARTH, HAMLET_SITES, HAMLET_SLABS } from '../countryside/hamletLayout';
import { ISLET } from '../countryside/isletLayout';
import { PAGODA_PAVING } from '../countryside/pagodaLayout';
import { ISLET_EARTH, ISLET_PAVING } from '../islet/ground';
import { COUNTRY_WATER, FARMS, KILN_YARD, PASTURE } from '../countryside/layout';
import { bankFor } from '../terrain/Channel';
import { coverOf } from '../terrain/coverOf';
import { SALT_YARD } from '../countryside/coastFields';
import { COAST } from '../countryside/seaLayout';
import { CULVERT, FAIR_GROUNDS, YARD_CROSSING } from '../countryside/southLayout';
import { BACKYARD_EARTH, BACKYARD_PAVING } from './backyard';
import { SIDE_GATE, YARD_GATE } from './buildCommunalYard';
import { MARKET_AISLE } from './buildMarket';
import { VILLAGE_WHARF } from '../countryside/riverLayout';
import { FIELD, FISHING_JETTY } from './buildRiverside';
import { H_FRONT, PASSAGE, VILLAGE_YARD } from './buildVillageYard';
import { brickYard, gateApron } from './compounds';
import { ALL_COMPOUNDS, BLOCK_SPLIT, D_NORTH, POND_PATH } from './compoundPlan';
import { FAIR_BARE, FAIR_EARTH, FAIR_SLABS } from './fairEarth';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { HAMLET_COMPOUNDS } from './hamlets';
import {
  area,
  BACK,
  CROSS,
  DITCH,
  EDGE,
  FENCE,
  HEDGE,
  LAND,
  LANE,
  MAIN,
  MARKET,
  MARKET_SOUTH,
  MEADOW,
  ORCHARD,
  PRECINCT,
  ROAD,
  ROAD_END,
  VERGE,
} from './layout';

/** Tufts tried per meter of verge, and per square meter of open ground. */
const VERGE_DENSITY = 2.2;
const GARDEN_DENSITY = 0.5;
const BANK_DENSITY = 1.6;
/** Tufts on the shoulders of the ways: so many tries within so many meters of every other station. */
const WAYSIDE = 3.2;
const WAYSIDE_TUFTS = 14;
const WAYSIDE_EVERY = 2;
/** Old red brick, for the yards; worn sandy slabs for the main lane. */
const BRICK = PALETTE.wallPink;
const SLABS = PALETTE.sunlitCream;

const HALF = MAIN - VERGE;
const WEST = EDGE.west + VERGE;
const EAST = EDGE.east - VERGE;
const NORTH = EDGE.north + VERGE;
const SIDE = LANE + VERGE;
const BACK_LANE = BACK - VERGE;
const CROSS_LANE = { minZ: CROSS.north + VERGE, maxZ: CROSS.south - VERGE } as const;

/** Half the width of the path round the football field, and the lines it runs on. */
const TRACK = 1.2;
const LOOP = { west: -74, east: -48, north: -34.2, south: -8.2 } as const;
/**
 * By the river: the path in from the road, the loop round the football field and the way to the
 * fisherman's jetty and to the wharf.
 */
const MEADOW_PATHS: readonly Bounds[] = [
  area(FIELD.x - TRACK, LOOP.south + TRACK, FIELD.x + TRACK, ROAD.north),
  area(LOOP.west - TRACK, LOOP.south - TRACK, LOOP.east + TRACK, LOOP.south + TRACK),
  area(LOOP.west - TRACK, LOOP.north + TRACK, LOOP.west + TRACK, LOOP.south - TRACK),
  area(LOOP.west - TRACK, LOOP.north - TRACK, LOOP.east + TRACK, LOOP.north + TRACK),
  area(LOOP.east - TRACK, LOOP.north + TRACK, LOOP.east + TRACK, LOOP.south - TRACK),
  area(
    MEADOW.west + 0.3,
    FISHING_JETTY.z - FISHING_JETTY.width / 2,
    LOOP.west - TRACK,
    FISHING_JETTY.z + FISHING_JETTY.width / 2,
  ),
  area(MEADOW.west + 0.3, VILLAGE_WHARF.z - 1, LOOP.west - TRACK, VILLAGE_WHARF.z + 1),
];
const AISLE = 2;
/** The market square is laid with old brick. */
const MARKET_PAVING: readonly PavedStrip[] = [
  { ...area(MARKET_AISLE - AISLE, ORCHARD.maxZ, MARKET_AISLE + AISLE, ROAD.north), tint: SLABS },
  {
    ...area(MARKET.west + FENCE, ORCHARD.maxZ, MARKET_AISLE - AISLE, MARKET.south - FENCE),
    tint: BRICK,
  },
  {
    ...area(MARKET_AISLE + AISLE, ORCHARD.maxZ, MARKET.east - FENCE, MARKET.south - FENCE),
    tint: BRICK,
  },
];

/** The yard of the communal house, up to the steps of the hall, and the way in over the ditch. */
const YARD_FRONT = 22.7;
const YARD_PAVING: readonly PavedStrip[] = [
  { ...area(YARD_CROSSING.west, ROAD.south, YARD_CROSSING.east, PRECINCT.north), tint: SLABS },
  {
    ...area(
      YARD_GATE.x - YARD_GATE.width / 2,
      PRECINCT.north,
      YARD_GATE.x + YARD_GATE.width / 2,
      PRECINCT.north + FENCE,
    ),
    tint: SLABS,
  },
  {
    ...area(PRECINCT.west + FENCE, PRECINCT.north + FENCE, PRECINCT.east - FENCE, YARD_FRONT),
    tint: BRICK,
  },
  // And out through its side to the ground of the fair, to which another pipe leads over.
  {
    ...area(
      PRECINCT.west,
      SIDE_GATE.z - SIDE_GATE.width / 2,
      PRECINCT.west + FENCE,
      SIDE_GATE.z + SIDE_GATE.width / 2,
    ),
    tint: SLABS,
  },
  { ...FAIR_SLABS, tint: SLABS },
];

/** Over the culvert, and the square round the market hall. */
const SOUTH_PAVING: readonly PavedStrip[] = [
  { ...area(CULVERT.west, ROAD.south, CULVERT.east, DITCH.south + 0.6), tint: SLABS },
  { ...area(MARKET_AISLE - 3, DITCH.south + 0.6, MARKET_AISLE + 3, 20.3), tint: SLABS },
  { ...area(MARKET_SOUTH.minX, DITCH.south + 0.6, MARKET_AISLE - 3, 20.3), tint: BRICK },
  { ...area(MARKET_AISLE + 3, DITCH.south + 0.6, MARKET_SOUTH.maxX, 20.3), tint: BRICK },
  { ...area(MARKET_SOUTH.minX, 20.3, MARKET_SOUTH.maxX, 36), tint: BRICK },
];

/** The dike road ends this far under the dune, whose foot runs out over it. */
const UNDER_DUNE = 3;
/** Lanes of trodden earth, as rectangles that touch but do not overlap. */
const EARTH: readonly Strip[] = [
  // From the river to the foot of the dune, over which a path goes on to the sea.
  area(ROAD_END.west, ROAD.north, COAST.plan.foot + UNDER_DUNE, ROAD.south),
  { minX: WEST, maxX: -HALF, ...CROSS_LANE },
  { minX: HALF, maxX: EAST, ...CROSS_LANE },
  area(WEST, NORTH, EAST, BACK_LANE),
  area(WEST, BACK_LANE, -SIDE, CROSS_LANE.minZ),
  area(SIDE, BACK_LANE, EAST, CROSS_LANE.minZ),
  // The path along the pond, the passage behind the village yard and the footpath to the west lane.
  area(HALF, POND_PATH.minZ + VERGE, SIDE, POND_PATH.maxZ - 0.15),
  area(PASSAGE.minX + 0.2, BACK_LANE, PASSAGE.maxX, VILLAGE_YARD.minZ),
  area(-SIDE, VILLAGE_YARD.minZ + 0.3, VILLAGE_YARD.minX, -32.9),
  ...MEADOW_PATHS,
  // Trodden by whoever goes to sit under the big tree in the orchard.
  area(MARKET_AISLE - 1.1, -30.6, MARKET_AISLE + 1.1, ORCHARD.maxZ),
  ...GARDEN_EARTH,
  SALT_YARD,
  ...HAMLET_EARTH,
  ...FRIENDS_EARTH,
  ...FAIR_EARTH,
  ...ISLET_EARTH,
  ...DOG_YARD_EARTH,
  ...BACKYARD_EARTH,
];

/** What is laid with slabs or brick: the main lane, the yards and the ground under every gate. */
const PAVED: readonly PavedStrip[] = [
  { ...area(-HALF, BACK_LANE, HALF, ROAD.north), tint: SLABS },
  { ...area(VILLAGE_YARD.minX, VILLAGE_YARD.minZ, -HALF, CROSS_LANE.minZ), tint: BRICK },
  { ...area(PASSAGE.maxX, H_FRONT, -HALF, VILLAGE_YARD.minZ), tint: BRICK },
  // In front of the shop and in the yard beside it.
  { ...area(HALF, CROSS_LANE.maxZ, BLOCK_SPLIT - FENCE / 2, D_NORTH - HEDGE / 2), tint: BRICK },
  ...HAMLET_SLABS.map((slabs) => ({ ...slabs, tint: SLABS })),
  ...[...ALL_COMPOUNDS, ...HAMLET_COMPOUNDS, ...FRIEND_COMPOUNDS].flatMap((compound) => [
    { ...brickYard(compound), tint: BRICK },
    { ...gateApron(compound), tint: BRICK },
  ]),
  ...MARKET_PAVING,
  ...SOUTH_PAVING,
  ...YARD_PAVING,
  // The yards of the village hall and of the school.
  { ...HALL_PAVING, tint: SLABS },
  { ...SCHOOL_PAVING, tint: BRICK },
  ...ISLET_PAVING,
  ...PAGODA_PAVING,
  { ...DOG_YARD_SLABS, tint: BRICK },
  ...BACKYARD_PAVING.map((slabs) => ({ ...slabs, tint: SLABS })),
];

const surfaced = [...PAVED, ...EARTH];
const edges = findPavingEdges(surfaced);
/** Verges only grow where somebody walks past them. */
const NEAR: Bounds = {
  minX: ROAD_END.west,
  maxX: ROAD_END.east,
  minZ: EDGE.north,
  maxZ: DITCH.north,
};

const plan: GroundPlan = {
  grass: LAND,
  dug: COUNTRY_WATER,
  paved: PAVED,
  earth: EARTH,
  curbs: [],
  dirt: [
    // Under the haystacks and at the feet of the palms, where nothing grows.
    [-23.1, -11.4, 1.7, 1.7],
    [4.9, -3.4, 2, 2.2],
    [16.7, -35.7, 2.2, 2],
    [-15.6, -40.4, 2.1, 1.9],
    [17.4, -26.8, 0.95, 4.1],
    // Worn corners and the edges of the dike road.
    [-3.4, 3.1, 1.6, 0.8],
    [3.2, 3, 1.3, 0.7],
    [-13.6, 8.7, 2.4, 0.7],
    [11.8, 8.6, 1.9, 0.6],
    [-2.6, -20, 1.1, 1.9],
    [2.7, -43, 1.4, 0.8],
    [-11.3, -35.2, 1.3, 0.9],
    // In front of both goals, in the middle of the field and where the ferry lands.
    [FIELD.x, FIELD.north + 1.6, 2.6, 1.5],
    [FIELD.x, FIELD.south - 1.6, 2.6, 1.5],
    [FIELD.x + 0.6, -21, 1.6, 1.3],
    [MEADOW.west + 1.6, 5.9, 1.4, 2.2],
    // Under the market's big tree and along the foot of its front wall.
    [56.5, -3.3, 2.4, 1.9],
    [-46.3, -4.3, 2.3, 1.9],
    ...FAIR_BARE,
    ...DOG_YARD_BARE,
  ],
};

function clip(bed: Bounds, to: Bounds): Bounds | null {
  const clipped = {
    minX: Math.max(bed.minX, to.minX),
    maxX: Math.min(bed.maxX, to.maxX),
    minZ: Math.max(bed.minZ, to.minZ),
    maxZ: Math.min(bed.maxZ, to.maxZ),
  };
  return clipped.minX < clipped.maxX && clipped.minZ < clipped.maxZ ? clipped : null;
}

const ISLET_GROUND: Bounds = area(
  ISLET.x - ISLET.halfX,
  ISLET.z - ISLET.halfZ,
  ISLET.x + ISLET.halfX,
  ISLET.z + ISLET.halfZ,
);

const meadow = (bounds: Bounds, density = GARDEN_DENSITY): PlantingBed => ({
  ...bounds,
  attempts: Math.round((bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ) * density),
});

/** Both banks of a canal, from their foot to the water. */
function banksOf(canal: Bounds): PlantingBed[] {
  const { minX, maxX, minZ, maxZ } = canal;
  const { out, lip } = bankFor(canal);
  return (
    maxX - minX >= maxZ - minZ
      ? [area(minX, minZ - out, maxX, minZ + lip), area(minX, maxZ - lip, maxX, maxZ + out)]
      : [area(minX - out, minZ, minX + lip, maxZ), area(maxX - lip, minZ, maxX + out, maxZ)]
  ).map((bank) => meadow(bank, BANK_DENSITY));
}

/** Tufts grow along every verge, and thinly over every garden, bank and patch of grass. */
const beds: readonly PlantingBed[] = [
  ...edges.flatMap((edge) => {
    const verge = clip(alongEdge(edge, VERGE), NEAR);
    if (!verge) return [];
    const length = Math.max(verge.maxX - verge.minX, verge.maxZ - verge.minZ);
    return [{ ...verge, attempts: Math.ceil(length * VERGE_DENSITY) }];
  }),
  meadow(area(EDGE.west, EDGE.north, EDGE.east, EDGE.south)),
  meadow(area(EDGE.west, EDGE.south, EDGE.east, DITCH.north), 0.8),
  // Along the dike road where it runs between the paddies, and in front of meadow and market.
  meadow(area(ROAD_END.west, ROAD.south, EDGE.west, DITCH.north), 0.8),
  meadow(area(EDGE.east, ROAD.south, ROAD_END.east, DITCH.north), 0.8),
  meadow(area(MEADOW.west, MEADOW.south, MEADOW.east, ROAD.north), 0.8),
  meadow(area(MARKET.west, MARKET.south, MARKET.east, ROAD.north), 0.8),
  // The meadow by the river, the orchard, and the grass round the communal house.
  meadow(area(MEADOW.west, MEADOW.north, MEADOW.east, MEADOW.south), 0.3),
  meadow(ORCHARD, 0.55),
  meadow(area(PRECINCT.west, YARD_FRONT, PRECINCT.east, PRECINCT.south), 0.3),
  meadow(area(PRECINCT.west - 1, DITCH.south, PRECINCT.east + 1, PRECINCT.north), 1),
  // Beyond the fences, between them and the first paddies.
  meadow(area(EDGE.east + FENCE, EDGE.north, EDGE.east + 0.9, ROAD.north), 2),
  meadow(area(-9, EDGE.north - 0.9, 9, EDGE.north - FENCE), 2),
  // Out in the fields: along both shoulders of every way, on the dyke and round the farms.
  ...COUNTRY_LANDSCAPE.stations.flatMap((stations) =>
    stations
      .filter((_, index) => index % WAYSIDE_EVERY === 0)
      .map(({ x, z }) => ({
        ...area(x - WAYSIDE, z - WAYSIDE, x + WAYSIDE, z + WAYSIDE),
        attempts: WAYSIDE_TUFTS,
      })),
  ),
  ...[FARMS, KILN_YARD, PASTURE, PAGODA, HALL_YARD, SCHOOL, ISLET_GROUND].map((bounds) =>
    meadow(bounds, 0.25),
  ),
  ...HAMLET_SITES.map(({ grounds }) => meadow(grounds)),
  meadow(FRIENDS_GROUNDS),
  meadow(area(FRIENDS_YARDS.maxX - 1, FRIENDS_YARDS.minZ, FRIENDS_YARDS.maxX, MARKET.north), 1),
  meadow(FAIR_GROUNDS, 1),
  meadow(DOG_YARD_GROUNDS, 0.9),
  meadow(DOG_YARD_VERGE, 0.9),
  meadow(GROVE, 0.1),
  ...COUNTRY_WATER.flatMap(banksOf),
];

/** The hamlet's ground: earth lanes with grass verges, brick yards and gardens. */
export const NEIGHBORHOOD_GROUND = { plan, beds } as const;

/** Whether a spot is paved or trodden bare, so that nothing is planted there. */
export const isPaved = coverOf(surfaced);

/**
 * How far around the player the sun's shadows reach, and how tall what throws them is: the map
 * is too long for one shadow map, so the shadows go where the player goes.
 */
export const NEIGHBORHOOD_LIT: LitReach = { radius: 34, height: 11 };
