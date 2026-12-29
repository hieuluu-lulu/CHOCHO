import { PALETTE } from '../../../data/palette';
import {
  FRIEND_LOTS,
  FRIENDS_GREEN,
  FRIENDS_LANE,
  LANE_GAP,
} from '../countryside/friendsLaneLayout';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { addArecaPalm } from '../kit/palms';
import { addTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addSignpost } from '../kit/signs';
import { addUtilityPole, addWires } from '../kit/utilities';
import type { WorldBuilder } from '../WorldBuilder';
import { addCompound, addFence, houseOf, type BuildersOf } from './compounds';
import { FRIEND_COMPOUNDS } from './friendsLane';
import { EDGE, FACING, FENCE, HEDGE, ROAD } from './layout';

export const LANE_PARTS = ['south', 'north'] as const;
export type LanePart = (typeof LANE_PARTS)[number];

/** So many of the houses belong to the southern part, which one sees from the road. */
const SPLIT = 4;
const TEXT = 'NGÕ MỚI';
/** The lamps stand against the fence of the hamlet, and hang out over the lane. */
const POLE_X = EDGE.east + FENCE + 0.18;
const POLES: Readonly<Record<LanePart, readonly number[]>> = {
  south: [1.9, -15.4, -31.4, -48.4],
  north: [-48.4, -65.4, -82.4],
};
/** Palms where the lane runs along the paddies. */
const PALMS = [-52.6, -58.2, -70, -75.8] as const;

/** Stone laid across the gap in the fence: a step for a person, too high for a dog. */
function addThreshold(world: WorldBuilder): void {
  const [deep, long] = [0.56, LANE_GAP.half * 2];
  world.place({ x: EDGE.east + FENCE / 2, z: LANE_GAP.z }, (prop) => {
    prop.solidBox(deep, VERANDA_FLOOR, long);
    const slabs = 3;
    for (let slab = 0; slab < slabs; slab += 1) {
      const z = ((slab + 0.5) / slabs - 0.5) * long;
      const height = VERANDA_FLOOR - (slab === 1 ? 0 : 0.006);
      prop.box(PALETTE.stone, deep, height, long / slabs - 0.02, { z }, 'plaster');
    }
  });
}

/** How one gets in: from the end of the cross lane, and from the dike road. */
function addWaysIn(world: WorldBuilder): void {
  addThreshold(world);
  const x = EDGE.east + FENCE / 2;
  for (const side of [-1, 1]) {
    const z = LANE_GAP.z + side * (LANE_GAP.half + 0.05);
    addArecaPalm(world, { x, z, yaw: side, height: 5.7 + side * 0.4 });
  }
  addSignpost(world, {
    x: EDGE.east - 0.3,
    z: LANE_GAP.z - LANE_GAP.half - 0.4,
    yaw: FACING.west,
    arms: [{ text: TEXT, towards: 'right' }],
  });
  addSignpost(world, {
    x: EDGE.east - 0.1,
    z: ROAD.north - 0.1,
    yaw: FACING.south,
    arms: [{ text: TEXT, towards: 'right' }],
  });
}

/** Where the lane ends among the paddies: a tree, and a bench that looks out over them. */
function addGreen(world: WorldBuilder): void {
  const { maxX, maxZ, minZ } = FRIENDS_GREEN;
  const z = (minZ + maxZ) / 2;
  addTree(world, { x: maxX - 1.6, z, scale: 1.75, solid: true });
  addStoneBench(world, { x: FRIENDS_LANE.x + 1.9, z: z - 0.4, yaw: FACING.west });
}

/** The lane of the friends: their compounds side by side, all looking west over the lane. */
export function buildFriendsLane(world: WorldBuilder, part: LanePart, open: BuildersOf): void {
  const south = part === 'south';
  const [from, to] = south ? [0, SPLIT] : [SPLIT, FRIEND_COMPOUNDS.length];
  const { front, south: first, width } = FRIEND_LOTS;
  for (const compound of FRIEND_COMPOUNDS.slice(from, to)) addCompound(world, compound, open);
  // Hedges and bamboo in turns, from the lane to the back of the houses.
  for (let side = south ? 0 : SPLIT + 1; side <= to; side += 1) {
    const z = first - side * width;
    const next = FRIEND_COMPOUNDS[Math.min(side, FRIEND_COMPOUNDS.length - 1)];
    if (!next) continue;
    addFence(world, side % 2 === 0 ? 'hedge' : 'bamboo', front + HEDGE, z, houseOf(next).maxX, z);
  }
  if (south) addWaysIn(world);
  else {
    addGreen(world);
    PALMS.forEach((z, index) => {
      addArecaPalm(world, { x: EDGE.east + 0.4, z, yaw: z, height: 6.2 + (index % 3) * 0.6 });
    });
  }
  const poles = POLES[part];
  poles.forEach((z, index) => {
    // Where the parts meet they have one between them.
    if (!south && index === 0) return;
    addUtilityPole(world, { x: POLE_X, z, solid: true, lamp: FACING.east });
  });
  poles.slice(1).forEach((z, index) => {
    addWires(world, [POLE_X, poles[index] ?? z], [POLE_X, z]);
  });
}
