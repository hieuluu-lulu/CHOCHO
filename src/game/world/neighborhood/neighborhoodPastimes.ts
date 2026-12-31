import { SCHOOL_DRUM } from '../countryside/civicLayout';
import { COUNTRY_LANDSCAPE } from '../countryside/fields';
import { ISLET, ISLET_LANDING, KITE_STAND, PASTURE_KITES } from '../countryside/isletLayout';
import { LAKE_FISHING } from '../countryside/eastLayout';
import { PLANTING_PLOT } from '../countryside/layout';
import { BEACH_KITES, COAST, RING_LENDER, SEA_JETTY } from '../countryside/seaLayout';
import { JETTY_HEIGHT } from '../kit/riverside';
import { PAGODA_RITES } from '../countryside/pagodaLayout';
import { FEAST_GIVING, FEAST_SPEAKER, FEAST_STOOLS } from '../islet/feastPlan';
import { SCHOOL_DRUM_HEIGHT } from '../kit/schoolhouse';
import type { AreaPastimes } from '../Area';
import { POND_FISHING } from './buildPondBlock';
import { FERRYMAN, FIELD, FIELD_FANS, FISHING_JETTY, LANDING } from './buildRiverside';
import { GARDEN_RAID } from '../countryside/gardenRaid';
import { HEIST_PLACE } from '../countryside/dogYardLayout';
import { GAME_BOARD } from './buildCommunalYard';
import { RACE_GROUND } from './raceGround';
import { TUG_GROUND } from './tugGround';
import { BIKE_GROUND } from './bikeGround';
import { NEIGHBORHOOD_FAIR } from './fairGround';
import { GIFT_SPOTS } from './giftStalls';
import { MARKET_HIDING } from './marketHiding';
import { FACING, MEADOW } from './layout';
import { STOCK_PLACE } from './stockStall';
import { DELIVERY_PLACES, FISH_BUYERS, PRODUCE_BUYERS, WAGES_SPOT } from './workPlaces';

/** The boat lies along the south side of either landing. */
const BESIDE = 2.3;
const VILLAGE_LANDING = MEADOW.west;
/** The river's water, and that of the pond inside its kerb. */
const RIVER_LEVEL = 0.05;
const POND_LEVEL = 0.15;
/** The boards of the landing on the islet, whose foot is on the sand. */
const ISLET_LANDING_FLOOR =
  JETTY_HEIGHT + COUNTRY_LANDSCAPE.heightAt(ISLET_LANDING.x, ISLET_LANDING.z);
/** One sits at the end of a landing, so far from its edge. */
const EDGE = 0.7;

/**
 * Where there is something to do besides teasing dogs: the ferry, places to fish, kites on
 * the islet and in the pasture, the school's drum, and a corner of a paddy still to be planted;
 * and where money is earned. The tea is not in it: where that grows only the finished land knows.
 */
export const NEIGHBORHOOD_PASTIMES: Omit<AreaPastimes, 'boat' | 'tea'> = {
  ferry: {
    village: {
      boat: { x: VILLAGE_LANDING - 4.7, z: LANDING.z + BESIDE },
      board: { x: VILLAGE_LANDING - 2, z: LANDING.z + 0.6, radius: 4.3 },
      ashore: { x: VILLAGE_LANDING - 2.4, y: JETTY_HEIGHT, z: LANDING.z + 0.3, yaw: FACING.east },
      bicycle: { x: VILLAGE_LANDING + 1.6, z: LANDING.z + 0.5, yaw: FACING.east },
      step: { x: VILLAGE_LANDING - 5.4, z: LANDING.z + 0.82 },
      foot: { x: VILLAGE_LANDING + 0.3, z: LANDING.z + 0.7 },
      wait: [
        { x: VILLAGE_LANDING + 1.1, z: LANDING.z + 1.9, yaw: FACING.west - 0.2 },
        { x: VILLAGE_LANDING + 2, z: LANDING.z + 2.1, yaw: FACING.west + 0.3 },
      ],
    },
    islet: {
      boat: { x: ISLET_LANDING.x + 6.4, z: ISLET_LANDING.z + BESIDE },
      board: { x: ISLET_LANDING.x + 3.4, z: ISLET_LANDING.z + 0.4, radius: 3.8 },
      ashore: {
        x: ISLET_LANDING.x + 2.4,
        y: JETTY_HEIGHT + 0.1,
        z: ISLET_LANDING.z + 0.3,
        yaw: FACING.west,
      },
      bicycle: { x: ISLET_LANDING.x - 3.6, z: ISLET_LANDING.z - 0.3, yaw: FACING.west },
      step: { x: ISLET_LANDING.x + 5.4, z: ISLET_LANDING.z + 0.82 },
      foot: { x: ISLET_LANDING.x - 0.3, z: ISLET_LANDING.z + 0.7 },
      wait: [
        { x: ISLET_LANDING.x - 1.3, z: ISLET_LANDING.z + 2, yaw: FACING.east + 0.2 },
        { x: ISLET_LANDING.x - 2.2, z: ISLET_LANDING.z + 2.2, yaw: FACING.east - 0.3 },
      ],
    },
    ferryman: FERRYMAN,
    bend: 5,
  },
  fishing: [
    {
      x: VILLAGE_LANDING - FISHING_JETTY.length + EDGE,
      z: FISHING_JETTY.z,
      yaw: FACING.west,
      cast: 4.4,
      water: RIVER_LEVEL,
      floor: JETTY_HEIGHT,
    },
    {
      x: ISLET_LANDING.x + ISLET_LANDING.length - EDGE,
      z: ISLET_LANDING.z - 0.5,
      yaw: FACING.east,
      cast: 4.4,
      water: RIVER_LEVEL,
      floor: ISLET_LANDING_FLOOR,
    },
    // The village pond: its washing jetty, and the bank all round.
    ...POND_FISHING.map((spot) => ({ ...spot, water: POND_LEVEL })),
    // The lotus lake: its decks, and halfway along the walk.
    ...LAKE_FISHING.map((spot) => ({ ...spot, water: RIVER_LEVEL })),
  ],
  kites: [KITE_STAND, PASTURE_KITES, BEACH_KITES].map(({ x, z }) => ({ x, z })),
  drum: {
    skin: { x: SCHOOL_DRUM.x, y: SCHOOL_DRUM_HEIGHT, z: SCHOOL_DRUM.z + 0.42 },
    stand: { x: SCHOOL_DRUM.x, z: SCHOOL_DRUM.z + 1.2, yaw: FACING.north },
  },
  planting: { plot: PLANTING_PLOT, farmer: WAGES_SPOT },
  football: { ...FIELD, fans: FIELD_FANS },
  feast: FEAST_STOOLS,
  gifts: { stalls: GIFT_SPOTS, altar: FEAST_GIVING },
  speaker: { ...FEAST_SPEAKER, y: ISLET.height, yaw: FACING.south },
  worship: PAGODA_RITES,
  fishBuyers: FISH_BUYERS,
  produceBuyers: PRODUCE_BUYERS,
  delivery: DELIVERY_PLACES,
  bathing: {
    rings: { x: RING_LENDER.x + 0.95, z: RING_LENDER.z },
    jetty: { x: SEA_JETTY.x + SEA_JETTY.length - 2, z: SEA_JETTY.z },
    inland: COAST.plan.foot + 6,
  },
  board: GAME_BOARD,
  hiding: MARKET_HIDING,
  raid: GARDEN_RAID,
  tug: TUG_GROUND,
  race: RACE_GROUND,
  bikes: BIKE_GROUND,
  fair: NEIGHBORHOOD_FAIR,
  heist: HEIST_PLACE,
  livestock: STOCK_PLACE,
};
