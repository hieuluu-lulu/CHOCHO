import type { Spot } from '../../navigation/Spot';
import { HomeRoads, type HomeRoadPlan, type HouseDoor } from '../../navigation/HomeRoads';
import type { NavGraph } from '../../navigation/NavGraph';
import { Shelters, type ShelterPlan } from '../../navigation/Shelters';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { DONG_FARMS } from '../countryside/buildCountryside';
import { WEAVER_HOUSE } from '../countryside/buildGrove';
import { HALL_YARD } from '../countryside/civicLayout';
import { MELONS } from '../countryside/coastFields';
import { HAMLET_FRONT, HAMLET_SITES, XOM_DUOI } from '../countryside/hamletLayout';
import { PAGODA, PLANK_BRIDGE } from '../countryside/eastLayout';
import { FRIENDS_LANE, LANE_GAP } from '../countryside/friendsLaneLayout';
import {
  BANYAN_SQUARE,
  CROSS_LANES,
  FEAST_YARD,
  FERRY_SQUARE,
  FERRY_WALK,
  NORTH_LANE,
  SOUTH_LANE,
  STREET,
} from '../countryside/isletLayout';
import { GROVE_BRIDGE } from '../countryside/groveLayout';
import { BRIDGE, COUNTRY_WAYS, FARMS } from '../countryside/layout';
import { PAGODA_GATE } from '../countryside/pagodaLayout';
import { BEACH_SHELTERS, DUNE_PATH } from '../countryside/seaLayout';
import { FIELD_PATH } from '../countryside/southLayout';
import { BEACH_SHELTER } from '../kit/beachShelter';
import { ISLET_HOMES } from '../islet/buildHomes';
import { stationsOf } from '../terrain/Way';
import { doorOf, frontOf } from './bedrooms';
import { YARD_GATE } from './buildCommunalYard';
import { FISHER_HUT } from './buildRiverside';
import { HOUSE_F, HOUSE_H } from './buildVillageYard';
import { COMPOUND_C, COMPOUND_D, COMPOUND_E, HOME_COMPOUND, POND_COMPOUND } from './compoundPlan';
import { onMap, type CompoundOptions } from './compounds';
import { FAIR_ACROSS, FAIR_LANE } from './fairGround';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { HAMLETS, HAMLET_COMPOUNDS } from './hamlets';
import { DITCH, EDGE, MARKET_SOUTH, PRECINCT, ROAD, ROAD_END } from './layout';

/** Every so many stations of a road, 1.8 m apart, there is a waypoint. */
const STATIONS = 4;
/** On a straight one so many meters apart. */
const PACE = 7.5;
/** So far from the end of a bridge one steps onto it without lifting a foot. */
const RAMP = 1.5;

/** A straight line of waypoints from one spot to another. */
function line([x1, z1]: readonly [number, number], [x2, z2]: readonly [number, number]): Spot[] {
  const steps = Math.max(Math.round(Math.hypot(x2 - x1, z2 - z1) / PACE), 1);
  return Array.from({ length: steps + 1 }, (_, step) => ({
    x: x1 + ((x2 - x1) * step) / steps,
    z: z1 + ((z2 - z1) * step) / steps,
  }));
}

const MIDDLE = (ROAD.north + ROAD.south) / 2;
const YARD_VERGE = 12.6;
const along = ({ minZ, maxZ }: { readonly minZ: number; readonly maxZ: number }): number =>
  (minZ + maxZ) / 2;
const [NORTH, STREET_Z, SOUTH] = [along(NORTH_LANE), along(STREET), along(SOUTH_LANE)];

/** From the lane through the gate of a compound, and so far into its yard. */
function throughGate(compound: CompoundOptions): Spot[] {
  const { offset } = compound.gate;
  return [-0.7, 0.95].map((z) => {
    const { minX, minZ } = onMap(compound, offset, z, offset, z);
    return { x: minX, z: minZ };
  });
}

/** Every road, lane and street that one can ride along, each as a line of spots. */
export const ROADS: HomeRoadPlan['roads'] = [
  line([ROAD_END.west + 3, MIDDLE], [ROAD_END.east, MIDDLE]),
  DUNE_PATH.map(([x, z]) => ({ x, z })),
  // From the road through the village gate.
  line([0, MIDDLE], [0, EDGE.south - 2]),
  // And across it into the yard of the communal house.
  line([YARD_GATE.x, MIDDLE], [YARD_GATE.x, PRECINCT.north + 2]),
  // Onto the ground of the fair and down to its end; and across it, from the path to that yard.
  line([FAIR_LANE, MIDDLE], [FAIR_LANE, 26.4]),
  line([FIELD_PATH.west, FAIR_ACROSS], [PRECINCT.west + 3, FAIR_ACROSS]),
  // Between the ditch and the wall of that yard, to the paddies behind it.
  line([PRECINCT.west, YARD_VERGE], [YARD_GATE.x, YARD_VERGE]),
  // On the bund to the other side of it, for whoever reaps the field between that wall and the path.
  line([1, 24], [-8.3, 24]),
  line([-8.3, 24], [-8.3, 13]),
  // Down the lanes of the hamlets south of the road, and in by every gate.
  ...HAMLET_SITES.map(({ lane: { x, south } }) => line([x, MIDDLE], [x, south - 1.2])),
  line(
    [XOM_DUOI.grounds.minX + 1, (DITCH.south + HAMLET_FRONT) / 2],
    [XOM_DUOI.grounds.maxX - 1, (DITCH.south + HAMLET_FRONT) / 2],
  ),
  ...HAMLET_COMPOUNDS.map(throughGate),
  // The lane of the friends: up from the road, along their gates, and in from the cross lane.
  line([FRIENDS_LANE.passage, MIDDLE], [FRIENDS_LANE.passage, LANE_GAP.z]),
  line([FRIENDS_LANE.x, LANE_GAP.z], [FRIENDS_LANE.x, FRIENDS_LANE.north]),
  line([EDGE.east - 1.6, LANE_GAP.z], [FRIENDS_LANE.x, LANE_GAP.z]),
  ...FRIEND_COMPOUNDS.map(throughGate),
  ...COUNTRY_WAYS.map((way) => {
    const stations = stationsOf(way);
    return stations.filter((_, index) => index % STATIONS === 0 || index === stations.length - 1);
  }),
  // Over the bridges, from where the ramp is as high as the deck.
  ...[BRIDGE, PLANK_BRIDGE, GROVE_BRIDGE].map(({ x, z, length }) => {
    const half = length / 2 + RAMP;
    return [
      { x: x - half, z },
      { x: x + half, z },
    ];
  }),
  // Through the pagoda's gate into its court.
  line([159, PAGODA_GATE.z], [142, PAGODA_GATE.z]),
  // The streets of the islet.
  line([BANYAN_SQUARE.maxX - 2, STREET_Z], [FERRY_WALK.maxX, STREET_Z]),
  line([NORTH_LANE.minX + 1, NORTH], [NORTH_LANE.maxX - 1, NORTH]),
  line([SOUTH_LANE.minX + 1, SOUTH], [SOUTH_LANE.maxX - 1, SOUTH]),
  line([CROSS_LANES.east, NORTH], [CROSS_LANES.east, SOUTH]),
  line([CROSS_LANES.west, NORTH], [CROSS_LANES.west, SOUTH]),
];

const house = (
  id: string,
  front: Spot & { readonly yaw: number },
  beds: number,
  swings = true,
): HouseDoor => ({
  id,
  x: front.x,
  z: front.z,
  yaw: front.yaw,
  beds,
  swings,
});

/** So many of the crowd live in a house: whole families, from the great-grandmother down. */
const BEDS = { hamlet: 11, islet: 9, weavers: 8 } as const;

/** The front doors that people go home by. Behind Vàng's nobody dares to. */
export const HOUSE_DOORS: readonly HouseDoor[] = [
  house('home', doorOf(HOME_COMPOUND), 0, false),
  // Those of the friends, where only the family lives: their doors stand open like the player's.
  house('c', doorOf(COMPOUND_C), 0, false),
  house('d', doorOf(COMPOUND_D), 0, false),
  house('e', doorOf(COMPOUND_E), 0, false),
  house('k', doorOf(POND_COMPOUND), 0, false),
  house('f', frontOf(HOUSE_F), 0, false),
  house('h', frontOf(HOUSE_H), 0, false),
  // And those of the player's own friends, whose doors nobody else goes in by.
  ...FRIEND_COMPOUNDS.map((each, index) =>
    house(`friend-${String(index + 1)}`, doorOf(each), 0, false),
  ),
  // Ông Lái's hut has room for nobody else.
  house('hut', FISHER_HUT, 0, false),
  ...DONG_FARMS.map((farm, index) => house(`dong-${String(index + 1)}`, doorOf(farm), BEDS.hamlet)),
  ...Object.entries(HAMLETS).flatMap(([id, compounds]) =>
    compounds.map((each, index) => house(`${id}-${String(index + 1)}`, doorOf(each), BEDS.hamlet)),
  ),
  house('weavers', frontOf(WEAVER_HOUSE), BEDS.weavers),
  ...ISLET_HOMES.map((home, index) =>
    house(`islet-${String(index + 1)}`, frontOf(home), BEDS.islet),
  ),
];

/**
 * Beyond the country that one can walk about in there are other hamlets, along these roads. All of
 * these spots lie on a road that goes on from there, for whoever is still seen walks on: none is
 * where a road ends. There is none on the islet: round it is only the river, and everybody there
 * has a house of their own.
 */
const BEYOND: HomeRoadPlan['beyond'] = [
  { id: 'lake', x: 233, z: -61 },
  { id: 'hill', x: 180, z: -147.5 },
  { id: 'pagoda', x: 160, z: -66 },
  { id: 'kiln', x: -19, z: -148.4 },
  { id: 'dyke', x: -70, z: -99 },
  { id: 'pasture', x: 84, z: -129 },
  { id: 'south', x: -48, z: 34.4 },
  { id: 'south-gate', x: 26, z: 36 },
  { id: 'south-east', x: 121, z: 32 },
];

/** The ways home of xóm Quẹo, over whatever is solid in it; `lanes` are those the dogs run on. */
export function createHomeRoads(world: CollisionWorld, lanes: NavGraph): HomeRoads {
  return new HomeRoads(world, {
    lanes,
    roads: ROADS,
    greens: [
      { ...MARKET_SOUTH, minX: MARKET_SOUTH.minX + 1.2, minZ: MARKET_SOUTH.minZ + 1.2, pitch: 4 },
      {
        minX: PRECINCT.west + 1.6,
        maxX: PRECINCT.east - 1.6,
        minZ: PRECINCT.north + 2,
        maxZ: 22.4,
        pitch: 4,
      },
      { ...HALL_YARD, minX: HALL_YARD.minX + 1.5, minZ: HALL_YARD.minZ + 1.5, pitch: 5 },
      { ...PAGODA, minX: PAGODA.minX + 1.5, minZ: PAGODA.minZ + 1.5, pitch: 5 },
      { ...MELONS, pitch: 5 },
      { ...FARMS, minX: FARMS.minX + 2, pitch: 4 },
      { minX: 266, maxX: 291, minZ: -72, maxZ: 112, pitch: 7.5 },
      { ...FERRY_SQUARE, minX: FERRY_SQUARE.minX + 1.5, minZ: FERRY_SQUARE.minZ + 1.5, pitch: 5 },
      // The gardens behind the houses of the islet.
      { minX: -258, maxX: -210, minZ: -57, maxZ: -39, pitch: 4 },
      { minX: -260, maxX: -226, minZ: 25, maxZ: 40, pitch: 4 },
      { ...FEAST_YARD, minX: FEAST_YARD.minX + 1.5, minZ: FEAST_YARD.minZ + 1.5, pitch: 3.6 },
    ],
    doors: HOUSE_DOORS,
    beyond: BEYOND,
  });
}

/**
 * Roofs that are everybody's when it rains: where one would run from the squares and the fields. No
 * trees among them, however broad their crowns are: nobody stands under one in a thunderstorm.
 */
const PUBLIC_ROOFS: ShelterPlan['roofs'] = [
  // The market: its hall with the canopies beside it, the rows of kiosks and the shops by the road.
  { minX: 45, maxX: 86, minZ: 15, maxZ: 38 },
  { minX: 45, maxX: 87, minZ: -21, maxZ: 0 },
  // The communal house, the village hall, the school's porch and the hall of the pagoda.
  { minX: -31.5, maxX: -16.5, minZ: 22.5, maxZ: 32 },
  { minX: 26.5, maxX: 38, minZ: -12.4, maxZ: -9.8 },
  { minX: 118.5, maxX: 146, minZ: -22.5, maxZ: -16 },
  { minX: 119.5, maxX: 134, minZ: -62.6, maxZ: -43.5 },
  // On the islet: the tent of the feast, the hall by the landing and the eaves along the street.
  { minX: -239, maxX: -215, minZ: -21.2, maxZ: -8.2 },
  { minX: -199, maxX: -190, minZ: 11.8, maxZ: 20.6 },
  { minX: -265, maxX: -196, minZ: 2.2, maxZ: 3.2 },
  { minX: -265, maxX: -196, minZ: 8.8, maxZ: 9.8 },
  { minX: -233, maxX: -221, minZ: -25.4, maxZ: -23.8 },
  // Out in the country: the weavers' shed, and the huts of fields, salt pans, tea, lake and beach.
  { minX: 29, maxX: 36.5, minZ: -216.4, maxZ: -204.2 },
  { minX: -18.4, maxX: -14.6, minZ: -215, maxZ: -212 },
  { minX: 106.4, maxX: 109, minZ: -28, maxZ: -25 },
  { minX: 25.4, maxX: 28, minZ: -148, maxZ: -145.4 },
  { minX: 217, maxX: 221.8, minZ: 35, maxZ: 39.4 },
  { minX: 197, maxX: 203, minZ: -41.8, maxZ: -35 },
  { minX: 229.4, maxX: 232.6, minZ: -10, maxZ: -7 },
  { minX: 270.8, maxX: 272.8, minZ: -7.6, maxZ: -3.8 },
  ...BEACH_SHELTERS.map(({ x, z }) => ({
    minX: x - BEACH_SHELTER.z,
    maxX: x + BEACH_SHELTER.z,
    minZ: z - BEACH_SHELTER.x,
    maxZ: z + BEACH_SHELTER.x,
  })),
];

/** Where xóm Quẹo stays dry. */
export function createShelters(world: CollisionWorld, roads: HomeRoads): Shelters {
  // Behind Vàng's gate nobody looks for a roof either.
  return new Shelters(world, roads, { doors: HOUSE_DOORS, roofs: PUBLIC_ROOFS });
}
