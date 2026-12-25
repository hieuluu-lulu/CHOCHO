import { VILLAGER_SOLID } from '../../entities/Villager/Villager';
import type { Solid } from '../../physics/Solid';
import type { AreaStory } from '../../systems/StorySystem';
import { FERRYMAN } from './buildRiverside';
import { FACING } from './layout';

/** Height of the shop's floor: the shopkeeper stands on it, behind the counter. */
const SHOP_FLOOR = 0.25;
/** Cô Hạnh sweeps here, in the yard of the communal house: from her the wind takes the hats. */
const HANH = { x: 68.6, z: -25.4 } as const;
const HER_HANDS = { x: HANH.x, y: 1.2, z: HANH.z } as const;
/** Tí waits here, his backpack on his back. */
const TI = { x: 3.3, z: -18.9 } as const;

/**
 * Where the story plays, in Xóm Quẹo and around it. Tí and Na wait at the crossroads, on the
 * shop's corner, half turned to each other; bác Tư is behind his counter, between two strings of
 * sachets, looking out on the main lane. Cô Hạnh keeps the yard of the communal house, chú Bảy
 * stands by the bicycles he mends, bà Sáu behind her fruit, and ông Lái at the end of the
 * landing. The page that the wind takes comes down across the lane, in front of the gate of
 * Vàng's yard: whoever fetches it comes close enough for Vàng to bark, and far enough from it to
 * get away. The ball rolls out to the market, on the far side of it from Ú.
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
    { id: 'co-hanh', ...HANH, facing: FACING.west + 0.5, solid: true },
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
  ],
  things: [
    { flag: 'page-found', x: -1.6, z: -13.8 },
    // Halfway along each shortcut, so that whoever reaches the arrow has taken it.
    { flag: 'shortcut-yard', x: -11.4, z: -41.2, yaw: 0 },
    { flag: 'shortcut-house', x: 4.3, z: -40.4, yaw: 0 },
    { flag: 'den-found', x: -14.2, z: -39.1, yaw: 0.6 },
    { flag: 'hat-steps', x: 60.2, z: -28.8, from: HER_HANDS },
    { flag: 'hat-urn', x: 63, z: -23.6, from: HER_HANDS },
    { flag: 'hat-tree', x: 76.6, z: -27.4, from: HER_HANDS },
    { flag: 'ball-found', x: 74.6, z: -9.9, from: { x: 65, y: 0.2, z: -20.2 } },
    // At Tí's feet, where it falls out of his backpack.
    { flag: 'last-page-found', x: 2.1, z: -20.2, from: { x: TI.x, y: 1.3, z: TI.z } },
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
};

/** What is in the way of whoever walks, or runs, into the people who stand in the open. */
export function villagerSolids(story: AreaStory): Solid[] {
  return story.villagers
    .filter(({ solid }) => solid)
    .map(({ x, y = 0, z }) => ({
      kind: 'cylinder',
      x,
      z,
      minY: y,
      maxY: y + VILLAGER_SOLID.height,
      radius: VILLAGER_SOLID.radius,
    }));
}
