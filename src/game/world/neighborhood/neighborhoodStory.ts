import type { SpeakerId } from '../../../data/story';
import type { VillagerPlacement } from '../../entities/Villager/Villager';
import type { AreaStory } from '../../systems/StorySystem';
import { BIRD_HUT } from '../countryside/groveLayout';
import { MOUND } from '../countryside/layout';
import { RIVER_SURFACE } from '../river/createRiver';
import { YARD_GATE } from './buildCommunalYard';
import { FERRYMAN } from './buildRiverside';
import { NEIGHBORHOOD_BEDS } from './bedrooms';
import { FATHER, MOTHER } from './home';
import { FACING, MEADOW } from './layout';
import { NEIGHBOUR_HOMES } from './neighbourHomes';

/** Height of the shop's floor: the shopkeeper stands on it, behind the counter. */
const SHOP_FLOOR = 0.25;
/** Cô Hạnh sweeps here, in the yard of the communal house: from her the wind takes the hats. */
const HANH = { x: -27.6, z: 18.8 } as const;
const HER_HANDS = { x: HANH.x, y: 1.2, z: HANH.z } as const;
/** The player's father works here, across the ditch from the dike road. */
const FIELD = { x: -39.4, z: 12.7 } as const;
/** Tí waits here, his backpack on his back. */
const TI = { x: 3.3, z: -18.9 } as const;
/** Mực hides what it finds here, at the foot of a haystack. */
const DEN = { x: -14.2, z: -39.1 } as const;
/** On the night by the river the old box stands here, on the verge beside the landing. */
const BOX = { x: -76.4, y: 0, z: 2.9 } as const;

/** Down the middle of the ground on which the fair is held. */
const LANE = -47.2;

/** Somebody who has come to see it opened: they stand here, and look at it. */
const guest = (id: SpeakerId, x: number, z: number): VillagerPlacement => ({
  id,
  x,
  z,
  facing: Math.atan2(x - BOX.x, z - BOX.z),
  solid: true,
});

/**
 * Where the story plays, in Xóm Quẹo and around it. Tí and Na wait at the crossroads, on the
 * shop's corner, half turned to each other; bác Tư is behind his counter, between two strings of
 * sachets, looking out on the main lane. Cô Hạnh keeps the yard of the communal house, chú Bảy
 * stands by the bicycles he mends, bà Sáu behind her fruit, and ông Lái at the end of the
 * landing. The player's mother is at home, their father out in the fields. The page that the wind
 * takes comes down across the lane, in front of the gate of Vàng's yard: whoever fetches it comes
 * close enough for Vàng to bark, and far enough from it to get away. The ball rolls out of the
 * yard, over the ditch and along the verge of the dike road.
 *
 * Part Two goes out into the country: to the school's drum, the bamboo bridge, the pagoda, the
 * egret garden and the lighthouse, none of them where a dog lives, and to the banyan in the fields.
 * It ends on the verge beside the landing, where the road stays free for whoever takes the ferry.
 */
export const NEIGHBORHOOD_STORY: AreaStory = {
  villagers: [
    { id: 'ti', ...TI, facing: FACING.east + 0.7, solid: true },
    { id: 'na', x: 4.5, z: -19, facing: FACING.west - 0.7, solid: true },
    {
      id: 'bac-tu',
      x: 3.51,
      y: SHOP_FLOOR,
      z: -15.5,
      facing: FACING.west,
      solid: false,
      // Out in front of the shop, under the awning: over his head is the shop's header.
      sign: { x: 2.5, y: 2.12, z: -15.5 },
    },
    { id: 'mother', ...MOTHER, solid: true },
    { id: 'co-hanh', ...HANH, facing: FACING.east + 0.5, solid: true },
    { id: 'chu-bay', x: 78.9, z: -4.6, facing: FACING.south + 0.3, solid: true },
    {
      id: 'ba-sau',
      x: 48.5,
      z: -13.9,
      facing: FACING.south,
      solid: false,
      // Out in front of her stall, under the edge of its awning.
      sign: { x: 48.5, y: 2.05, z: -11.9 },
    },
    // Not in the way here: he comes and goes with his boat, which knows where he is.
    {
      id: 'ong-lai',
      x: FERRYMAN.x,
      y: FERRYMAN.y,
      z: FERRYMAN.z,
      facing: FERRYMAN.yaw,
      solid: false,
    },
    // He mends the bund between the yard of the communal house and the paddy of the reapers.
    { id: 'father', ...FIELD, facing: FACING.west + 0.35, solid: true, work: 'hoe' },
  ],
  things: [
    { flag: 'page-found', x: -1.6, z: -13.8 },
    // Halfway along each shortcut, so that whoever reaches the arrow has taken it.
    { flag: 'shortcut-yard', x: -11.4, z: -41.2, yaw: 0 },
    { flag: 'shortcut-house', x: 4.3, z: -40.4, yaw: 0 },
    { flag: 'den-found', ...DEN, yaw: 0.6 },
    { flag: 'hat-steps', x: -19.2, z: 22.2, from: HER_HANDS },
    { flag: 'hat-urn', x: -22, z: 17, from: HER_HANDS },
    { flag: 'hat-tree', x: -35.6, z: 20.8, from: HER_HANDS },
    { flag: 'ball-found', x: -40.6, z: 9.1, from: { x: YARD_GATE.x, y: 0.2, z: 13.2 } },
    // At Tí's feet, where it falls out of his backpack.
    { flag: 'last-page-found', x: 2.1, z: -20.2, from: { x: TI.x, y: 1.3, z: TI.z } },
    // Part Two. In front of the wall where the list hangs, and the photograph behind it.
    { flag: 'photo-seen', x: 2, z: -13.3 },
    { flag: 'corner-school', x: 140.2, z: -12.4 },
    { flag: 'corner-bridge', x: 53.4, y: 0.03, z: -130.8 },
    { flag: 'carving-pagoda', x: 142.6, y: 0.2, z: -62.2, yaw: 0.9 },
    { flag: 'carving-egrets', x: BIRD_HUT.x - 3, y: BIRD_HUT.floor, z: BIRD_HUT.z, yaw: -1.2 },
    { flag: 'carving-lighthouse', x: 274.8, y: 1.33, z: -154.6, yaw: -2.6 },
    // Behind the trunk, for whoever comes from the hamlet.
    { flag: 'box-found', x: MOUND.x + 1.8, y: MOUND.height, z: MOUND.z - 2.6, yaw: 2.4 },
    { flag: 'key-found', ...DEN, yaw: 0.6 },
    { flag: 'lamp-gate', x: -14, z: 3.1, yaw: FACING.south },
    { flag: 'lamp-garden', x: -31.4, z: 3.1, yaw: FACING.south },
    { flag: 'lamp-meadow', x: -47, z: 3.1, yaw: FACING.south },
    { flag: 'lamp-landing', x: -64.4, z: 3.1, yaw: FACING.south },
  ],
  // From the banyan by the passage into the kitchen garden, to the foot of its haystack.
  trail: [
    { x: -9.4, z: -29.6 },
    { x: -11.3, z: -33 },
    { x: -11.4, z: -38.4 },
    { x: -12.9, z: -38.9 },
  ],
  // Beside the counter, where whoever buys something stands and reads it.
  board: { x: 2.66, y: 1.35, z: -13.3, yaw: -Math.PI / 2 },
  // Round the box, open towards the road: whoever comes along it looks into their faces.
  gathering: [
    guest('bac-tu', -77.9, 2.2),
    guest('ong-lai', -77.1, 1.4),
    guest('ba-sau', -75.7, 1.4),
    guest('chu-bay', -74.9, 2.2),
    guest('co-hanh', -74.5, 3.2),
    guest('ti', -78, 3.6),
    guest('na', -77.4, 4.5),
    guest('mother', -74.6, 4.4),
    guest('father', -73.6, 3.7),
  ],
  // Side by side among those who look on, and out of everybody's way.
  fair: [
    { id: 'ti', x: LANE - 1.5, z: 19.7, facing: FACING.south + 0.1, solid: true },
    { id: 'na', x: LANE - 2.3, z: 19.95, facing: FACING.south - 0.2, solid: true },
  ],
  beds: NEIGHBORHOOD_BEDS,
  homes: [
    ...NEIGHBOUR_HOMES,
    { id: 'ong-lai', door: 'hut' },
    {
      id: 'father',
      door: 'home',
      within: { way: FATHER.way, place: { id: 'father', ...FATHER.seat } },
    },
  ],
  festival: {
    box: { ...BOX, yaw: FACING.south },
    lines: [
      { from: { x: -79.3, z: 1 }, to: { x: -79.3, z: 9.8 }, height: 3.1 },
      { from: { x: -71.4, z: 1 }, to: { x: -79.3, z: 1 }, height: 2.7 },
    ],
    river: {
      minX: MEADOW.west - 34,
      maxX: MEADOW.west - 7.5,
      minZ: -34,
      maxZ: 40,
      y: RIVER_SURFACE,
    },
  },
};
