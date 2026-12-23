import type { AreaFinds } from '../../systems/ExplorationSystem';
import { JETTY_HEIGHT } from '../kit/riverside';

/**
 * What there is to find in Xóm Quẹo and around it. Ten keepsakes lie in the yards, gardens and
 * corners of the hamlet, one of them in Vàng's yard, three at the market and three in the meadow
 * by the river; every one can be walked to, without a jump. The places cover all three parts, so
 * that whoever has seen them all has been everywhere.
 */
export const NEIGHBORHOOD_FINDS: AreaFinds = {
  keepsakes: [
    // Vàng has dragged somebody's sandal home.
    { id: 'honeycomb-sandal', x: -5.2, z: -16.4 },
    { id: 'spinning-top', x: -13.6, z: -23.3 },
    { id: 'marbles', x: 11.3, z: -15.4 },
    { id: 'clay-pig', x: -5.2, z: -7.6 },
    { id: 'pinwheel', x: -21.2, z: -7.1 },
    { id: 'star-lantern', x: 14.8, z: -35.2 },
    { id: 'kite', x: 20.6, z: -44.6 },
    { id: 'dough-rooster', x: -20.4, z: -39 },
    { id: 'paper-drum', x: 19.6, z: -4.6 },
    { id: 'bamboo-dragonfly', x: 14.75, z: -26.2 },
    // The market: behind the stele, behind the toy stall, and in the garden beyond the wall.
    { id: 'paper-mask', x: 52.2, z: -35.4 },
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
    { id: 'areca-grove', x: 16.4, z: -27.4, radius: 2.8 },
    // East along the dike road: the market, and the yard of the communal house behind it.
    { id: 'market', x: 65, z: -10, radius: 3.4 },
    { id: 'communal-house', x: 65, z: -25, radius: 3.6 },
    { id: 'bike-repair', x: 81.6, z: -3.4, radius: 2.6 },
    // West along it: the football field by the river, and the landing at the end of the road.
    { id: 'football-field', x: -61, z: -21, radius: 5 },
    { id: 'river-landing', x: -80.6, z: 5.9, radius: 2.6 },
  ],
};
