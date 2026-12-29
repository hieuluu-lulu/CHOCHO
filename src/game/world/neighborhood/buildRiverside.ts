import { addHaystack } from '../kit/farmyard';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addShadeTree } from '../kit/plants';
import { addBambooGoal, addPitchLines } from '../kit/playground';
import { addFishingPlace } from '../kit/fishingPlace';
import { addBoat, addFishRack, addJetty, addReeds, JETTY_HEIGHT } from '../kit/riverside';
import { addShed, SHED_DOOR } from '../kit/sheds';
import { addWharf } from '../kit/wharf';
import { VILLAGE_WHARF } from '../countryside/riverLayout';
import { SOUTH } from '../countryside/southLayout';
import type { WorldBuilder } from '../WorldBuilder';
import { sealBank, viewFence } from './barriers';
import { addFence } from './compounds';
import { buildGiftStall, GIFT_STALLS } from './giftStalls';
import { FACING, FENCE, HEDGE, MEADOW, ROAD, ROADSIDE_FENCE, run } from './layout';
import { buildRacecourse } from './buildRacecourse';
import { RACE_PIER } from './raceGround';
import { buildLandingFish } from './workPlaces';

/** The river's near bank. */
const BANK = MEADOW.west;
/** The landing at the end of the dike road, and the fisherman's own a little upstream. */
export const LANDING = { z: (ROAD.north + ROAD.south) / 2, length: 6, width: 2.4 } as const;
/** Where ông Lái stands on it while his boat waits. */
export const FERRYMAN = {
  x: BANK - 4.4,
  y: JETTY_HEIGHT,
  z: LANDING.z - 0.8,
  yaw: FACING.east + 0.3,
} as const;
export const FISHING_JETTY = { z: -24, length: 4.5, width: 1.8 } as const;
/** The football field: a goal at either end, north and south. */
export const FIELD = { x: -61, north: -30.6, south: -11.4, halfWidth: 5.6 } as const;
/**
 * From the side of the village children look on, a step behind the line and clear of the path: far
 * enough apart that one gets through between any two of them.
 */
export const FIELD_FANS = [
  { x: FIELD.x + 7, z: -24.8, yaw: FACING.west },
  { x: FIELD.x + 7.2, z: -23.1, yaw: FACING.west },
  { x: FIELD.x + 7.1, z: -18.7, yaw: FACING.west },
  { x: FIELD.x + 6.9, z: -17, yaw: FACING.west },
] as const;
/** The hedge along the front of the meadow stands on this line. */
const FRONT = MEADOW.south - HEDGE / 2;

/**
 * Bãi sông: the meadow by the river. A football field with two bamboo goals inside a loop of
 * trodden path, a fisherman's hut with its jetty and its catch hung up to dry, and at the end of
 * the dike road the landing where the ferry puts in. The river is looked at, not entered.
 */
export function buildRiverside(world: WorldBuilder): void {
  addEnclosure(world);
  addRiver(world);
  addField(world);
  addHut(world);
  buildGiftStall(world, GIFT_STALLS.village);
  buildLandingFish(world);
  buildRacecourse(world);
}

/** Fences towards the paddies, and a hibiscus hedge along the road with two ways in. */
function addEnclosure(world: WorldBuilder): void {
  const { east, north } = MEADOW;
  viewFence(world, run(east - FENCE / 2, north, east - FENCE / 2, ROADSIDE_FENCE));
  viewFence(world, run(BANK - FENCE, north - FENCE / 2, east, north - FENCE / 2));
  const ways = [BANK, -76.5, -73.5, -62.2, -57.8, east - FENCE];
  for (let index = 0; index < ways.length; index += 2) {
    const [from, to] = [ways[index] ?? 0, ways[index + 1] ?? 0];
    addFence(world, 'hedge', from, FRONT, to, FRONT);
  }
}

/** The bank, sealed but for the jetties and the wharf, and what floats and grows beyond it. */
function addRiver(world: WorldBuilder): void {
  const gaps = [FISHING_JETTY, LANDING, { z: VILLAGE_WHARF.z, width: 2 }, RACE_PIER].map(
    ({ z, width }) => [z - width / 2, z + width / 2] as const,
  );
  sealBank(world, BANK - FENCE / 2 - 0.05, MEADOW.north - 1, SOUTH.south + 1, gaps);
  addJetty(world, {
    x: BANK,
    z: LANDING.z,
    yaw: FACING.west,
    length: LANDING.length,
    width: LANDING.width,
  });
  addJetty(world, {
    x: BANK,
    z: FISHING_JETTY.z,
    yaw: FACING.west,
    length: FISHING_JETTY.length,
    width: FISHING_JETTY.width,
  });
  // Where the market boats of the cồn put in on this side.
  addWharf(world, { ...VILLAGE_WHARF, yaw: FACING.west, goods: ['greens', 'bread'] });
  // A boat at the fisherman's jetty. All others are not part of the scenery: they go about.
  addFishingPlace(world, {
    x: BANK - FISHING_JETTY.length + 0.7,
    y: JETTY_HEIGHT,
    z: FISHING_JETTY.z,
    yaw: FACING.west,
    seed: 9,
  });
  addBoat(world, { x: BANK - 3.2, y: 0.05, z: FISHING_JETTY.z + 1.7, yaw: 1.2 });

  const stands: readonly (readonly [z: number, count: number])[] = [
    [-38.4, 9],
    [-32.6, 7],
    [-30.6, 10],
    [-27.4, 7],
    [-19.6, 9],
    [-18.2, 11],
    [-1.9, 9],
    [1.6, 8],
    [10.9, 9],
  ];
  stands.forEach(([z, count], index) => {
    addReeds(world, { x: BANK - 1 - (index % 3) * 0.35, z, count, spread: 0.75 });
  });
}

/** Two goals and the lines, the old tree at the corner and the haystacks behind the field. */
function addField(world: WorldBuilder): void {
  // Their nets give way when the ball is in them: they are drawn with the game.
  addBambooGoal(world, { x: FIELD.x, z: FIELD.north, yaw: FACING.south });
  addBambooGoal(world, { x: FIELD.x, z: FIELD.south, yaw: FACING.north });
  addPitchLines(world, FIELD);

  addShadeTree(world, { x: -46.3, z: -4.3 });
  addHaystack(world, { x: -44.5, z: -37.2 });
  addHaystack(world, { x: -70.6, z: -37.7, scale: 0.9 });
  addArecaPalm(world, { x: -43.6, z: -14.2, height: 6.6 });
  addArecaPalm(world, { x: -43.9, z: -21.4, yaw: 2, height: 7.3 });
  addArecaPalm(world, { x: -43.5, z: -28.6, yaw: 4, height: 6.1 });
  addBananaPlant(world, { x: -78.5, z: -30.8, yaw: 1, scale: 1.6, solid: true });
  addBananaPlant(world, { x: -78.6, z: -4.6, yaw: 2.6, scale: 1.7, solid: true });
}

/** The fisherman's hut, where ông Lái sleeps as well: its place, and its door. */
const HUT = { x: -76.6, z: -20.9, yaw: FACING.east, depth: 2.6, width: 3.2 } as const;
export const FISHER_HUT = {
  x: HUT.x + HUT.depth / 2,
  z: HUT.z - SHED_DOOR * HUT.width,
  yaw: HUT.yaw,
} as const;

/** The fisherman's hut with its door to the field, his catch on a rack, and a boat ashore. */
function addHut(world: WorldBuilder): void {
  addShed(world, HUT);
  addFishRack(world, { x: -75.9, z: -16.9 });
  addBoat(world, { x: -76.6, y: 0.12, z: -7.4, yaw: 1.2, length: 4, solid: true });
}
