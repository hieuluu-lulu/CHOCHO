import { SCHOOL_DRUM } from '../countryside/civicLayout';
import { COUNTRY_LANDSCAPE } from '../countryside/fields';
import { ISLET_LANDING, KITE_STAND, PASTURE_KITES } from '../countryside/isletLayout';
import { LAKE_FISHING } from '../countryside/eastLayout';
import { PLANTING_PLOT } from '../countryside/layout';
import { JETTY_HEIGHT } from '../kit/riverside';
import { PAGODA_RITES } from '../countryside/pagodaLayout';
import { FEAST_STOOLS } from '../islet/feastPlan';
import { SCHOOL_DRUM_HEIGHT } from '../kit/schoolhouse';
import type { AreaPastimes } from '../Area';
import { POND_FISHING } from './buildPondBlock';
import { FIELD, FISHING_JETTY, LANDING } from './buildRiverside';
import { FACING, MEADOW } from './layout';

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
 * the islet and in the pasture, the school's drum, and a corner of a paddy still to be planted.
 */
export const NEIGHBORHOOD_PASTIMES: Omit<AreaPastimes, 'boat'> = {
  ferry: {
    village: {
      boat: { x: VILLAGE_LANDING - 4.7, z: LANDING.z + BESIDE },
      board: { x: VILLAGE_LANDING - 2, z: LANDING.z + 0.6, radius: 3.4 },
      ashore: { x: VILLAGE_LANDING - 2.4, y: JETTY_HEIGHT, z: LANDING.z + 0.3, yaw: FACING.east },
      bicycle: { x: VILLAGE_LANDING + 1.6, z: LANDING.z + 0.5, yaw: FACING.east },
    },
    islet: {
      boat: { x: ISLET_LANDING.x + 6.4, z: ISLET_LANDING.z + BESIDE },
      board: { x: ISLET_LANDING.x + 3.4, z: ISLET_LANDING.z + 0.4, radius: 3.2 },
      ashore: {
        x: ISLET_LANDING.x + 2.4,
        y: JETTY_HEIGHT + 0.1,
        z: ISLET_LANDING.z + 0.3,
        yaw: FACING.west,
      },
      bicycle: { x: ISLET_LANDING.x - 3.6, z: ISLET_LANDING.z - 0.3, yaw: FACING.west },
    },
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
  kites: [KITE_STAND, PASTURE_KITES].map(({ x, z }) => ({ x, z })),
  drum: {
    skin: { x: SCHOOL_DRUM.x, y: SCHOOL_DRUM_HEIGHT, z: SCHOOL_DRUM.z + 0.42 },
    stand: { x: SCHOOL_DRUM.x, z: SCHOOL_DRUM.z + 1.2, yaw: FACING.north },
  },
  planting: PLANTING_PLOT,
  football: FIELD,
  feast: FEAST_STOOLS,
  worship: PAGODA_RITES,
};
