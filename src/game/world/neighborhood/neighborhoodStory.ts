import { VILLAGER_SOLID } from '../../entities/Villager/Villager';
import type { Solid } from '../../physics/Solid';
import type { AreaStory } from '../../systems/StorySystem';
import { FACING } from './layout';

/** Height of the shop's floor: the shopkeeper stands on it, behind the counter. */
const SHOP_FLOOR = 0.25;

/**
 * Where the story plays in Xóm Quẹo. Tí and Na wait at the crossroads, on the shop's corner, half
 * turned to each other; bác Tư is behind his counter, between two strings of sachets, looking out
 * on the main lane. The page that
 * the wind takes comes down across the lane, in front of the gate of Vàng's yard: whoever fetches
 * it comes close enough for Vàng to bark, and far enough from it to get away.
 */
export const NEIGHBORHOOD_STORY: AreaStory = {
  villagers: [
    { id: 'ti', x: 3.3, z: -18.9, facing: FACING.east + 0.7, solid: true },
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
  ],
  page: { x: -1.6, z: -13.8 },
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
