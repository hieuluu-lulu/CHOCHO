import type { AreaFinds } from '../../systems/ExplorationSystem';
import { HALL_GATE, SCHOOL_GATE } from '../countryside/civicLayout';
import { BURNER } from '../countryside/pagodaLayout';
import { HILL_TOP, LAKE_WALK } from '../countryside/eastLayout';
import { HEIST_PLACE } from '../countryside/dogYardLayout';
import { BIRD_HUT } from '../countryside/groveLayout';
import { STREET } from '../countryside/isletLayout';
import { BRIDGE, MOUND } from '../countryside/layout';
import { BEACH, LIGHTHOUSE } from '../countryside/seaLayout';
import { JETTY_HEIGHT } from '../kit/riverside';
import { FAIR_LANE } from './fairGround';

/**
 * What there is to find in Xóm Quẹo and around it. Ten keepsakes lie in the yards, gardens and
 * corners of the hamlet, one of them in Vàng's yard, one across the road from it, two at the
 * market and three in the meadow by the river; every one can be walked to, without a jump. The
 * places cover all of that and the country around it, so that whoever has seen them all has been
 * everywhere.
 */
export const NEIGHBORHOOD_FINDS: AreaFinds = {
  keepsakes: [
    // Vàng has dragged somebody's sandal home.
    { id: 'honeycomb-sandal', x: -5.2, z: -16.4 },
    { id: 'spinning-top', x: -13.6, z: -23.3 },
    { id: 'marbles', x: 11.3, z: -15.4 },
    { id: 'clay-pig', x: -5.2, z: -7.6 },
    { id: 'pinwheel', x: -22.9, z: -13.2 },
    { id: 'star-lantern', x: 14.8, z: -35.2 },
    { id: 'kite', x: 20.6, z: -44.6 },
    { id: 'dough-rooster', x: -20.4, z: -39 },
    { id: 'paper-drum', x: 19.6, z: -4.6 },
    { id: 'bamboo-dragonfly', x: 17.3, z: -25.6 },
    // Behind the stele in the yard of the communal house.
    { id: 'paper-mask', x: -11.2, z: 28.8 },
    // The market: behind the toy stall, and at the far end of the orchard.
    { id: 'tin-boat', x: 77.6, z: -17.2 },
    { id: 'bamboo-flute', x: 85.9, z: -32.2 },
    // The meadow: under the old tree, at the end of the fisherman's jetty, behind the haystack.
    { id: 'shuttlecock', x: -45.4, z: -7.4 },
    { id: 'paper-boat', x: -83.4, y: JETTY_HEIGHT, z: -24 },
    { id: 'festival-ball', x: -43.9, z: -34.6 },
  ],
  places: [
    { id: 'village-gate', x: 0, z: 0, radius: 2.4 },
    { id: 'tea-stall', x: -8, z: 3.4, radius: 2.8 },
    { id: 'shop', x: 1.2, z: -15.4, radius: 2.4 },
    { id: 'banyan', x: -7.2, z: -27.2, radius: 4 },
    { id: 'lotus-pond', x: 9.2, z: -32.3, radius: 3.2 },
    { id: 'big-house', x: 7, z: -35.4, radius: 1.8 },
    { id: 'kitchen-garden', x: -13.9, z: -38.6, radius: 1.8 },
    { id: 'areca-grove', x: 17.4, z: -28, radius: 2.6 },
    // Across the dike road the yard of the communal house, and east along it the market.
    { id: 'communal-house', x: -24, z: 18.4, radius: 3.6 },
    { id: 'fair-ground', x: FAIR_LANE, z: 19, radius: 5 },
    // Among the paddies behind the hamlet, before the gate of ông Cửu.
    { id: 'dog-yard', x: HEIST_PLACE.meeting.x, z: HEIST_PLACE.meeting.z, radius: 5 },
    { id: 'market', x: 65, z: -10, radius: 3.4 },
    { id: 'bike-repair', x: 81.6, z: -3.4, radius: 2.6 },
    // West along it: the football field by the river, and the landing at the end of the road.
    { id: 'football-field', x: -61, z: -21, radius: 5 },
    { id: 'river-landing', x: -80.6, z: 5.9, radius: 2.6 },
    // Along the dike road between the hamlet and the market, and beyond the canal.
    { id: 'village-hall', x: HALL_GATE.x, z: -6, radius: 5 },
    { id: 'school', x: SCHOOL_GATE.x, z: -6, radius: 6 },
    // Around the fields.
    { id: 'brick-kiln', x: -20, z: -153, radius: 6 },
    { id: 'lonely-banyan', x: MOUND.x, z: MOUND.z, radius: 6 },
    { id: 'bamboo-bridge', x: BRIDGE.x, z: BRIDGE.z, radius: 4 },
    { id: 'pasture', x: 80, z: -113, radius: 8 },
    { id: 'dong-hamlet', x: 98, z: -84, radius: 9 },
    { id: 'egret-garden', x: BIRD_HUT.x, z: BIRD_HUT.z, radius: 7 },
    // The eastern land.
    { id: 'tea-hill', x: HILL_TOP.x, z: HILL_TOP.z, radius: 6 },
    { id: 'lotus-lake', x: LAKE_WALK.x, z: LAKE_WALK.z - LAKE_WALK.length / 2, radius: 6 },
    { id: 'pagoda', x: BURNER.x + 3, z: BURNER.z, radius: 7 },
    // The sea, at the end of the dike road.
    { id: 'beach', x: BEACH.x, z: BEACH.z, radius: BEACH.radius },
    { id: 'lighthouse', x: LIGHTHOUSE.x + 4, z: LIGHTHOUSE.z + 5, radius: 8 },
    { id: 'salt-fields', x: 214, z: 28, radius: 8 },
    // And over the river, where only the ferry goes.
    { id: 'river-islet', x: STREET.maxX - 8, z: (STREET.minZ + STREET.maxZ) / 2, radius: 9 },
  ],
};
