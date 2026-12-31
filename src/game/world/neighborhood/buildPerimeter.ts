import { addBambooHedge } from '../kit/bamboo';
import { addNoticeBoard } from '../kit/noticeBoard';
import { addArecaPalm } from '../kit/palms';
import { addTree } from '../kit/plants';
import { addSignpost } from '../kit/signs';
import { addStoneBench } from '../kit/props';
import { addTeaStall, TEA_STALL_DEPTH } from '../kit/teaStall';
import type { WorldBuilder } from '../WorldBuilder';
import { HALL_GATE, HALL_YARD, SCHOOL_GATE } from '../countryside/civicLayout';
import { LANE_GAP } from '../countryside/friendsLaneLayout';
import { BACK_GAP, LOOP_EAST, LOOP_WEST } from '../countryside/layout';
import { viewFence } from './barriers';
import {
  BAMBOO,
  DITCH,
  EDGE,
  FACING,
  FENCE,
  GATE_HALF_WIDTH,
  HOME_YARD,
  MARKET,
  MEADOW,
  ROAD,
  ROADSIDE_FENCE,
  run,
  TI_GARDEN,
} from './layout';
import { NOTICE_BOARD } from './neighborhoodPlay';
import { buildWorkStall, DEPOT } from './workPlaces';

/** The back lane looks out over the paddies between these two lines. */
export const NORTH_VIEW = 9;
/** Where the bamboo along the dike road stops, either side of the road. */
const ROADSIDE = { north: ROAD.north - 0.2, south: ROAD.south + 0.2 } as const;
/** Half the gap in the fence where a way sets out into the fields. */
const WAY_GAP = 2.6;
const OUTER = { west: EDGE.west - BAMBOO, north: EDGE.north - BAMBOO } as const;
/** Trees on the verge between the dike road and the ditch, where it runs between the paddies. */
const ROADSIDE_TREES: readonly (readonly [x: number, scale: number])[] = [
  [-66.5, 1.5],
  [-37.4, 1.6],
  [-30.2, 1.5],
  [27.2, 1.6],
  [38.4, 1.5],
  [52.4, 1.5],
  [79.5, 1.6],
  [94.6, 1.5],
  [107.2, 1.6],
  ...Array.from({ length: 13 }, (_, index) => {
    // Out east they stand in no order, but never where they would hide where a way comes in.
    const x = 121 + index * 9.6 + (index % 3) * 1.7;
    return [x, 1.45 + (index % 4) * 0.08] as const;
  }).filter(([x]) => Math.abs(x - SCHOOL_GATE.x) > 5),
];

/**
 * The bamboo hedge west and north of the hamlet. The sun stands in the south-east, so its shadow
 * falls away from the lanes and it does not need to cast one.
 */
export function buildBambooRing(world: WorldBuilder): void {
  const north = (OUTER.north + EDGE.north) / 2;
  /** Along the west, its inner face on the line `x`. */
  const west = (x: number, from: number, to: number): void => {
    addBambooHedge(world, {
      x: x - BAMBOO / 2,
      z: (from + to) / 2,
      sizeX: BAMBOO,
      sizeZ: to - from,
    });
  };
  // Round Tí's garden it stands farther out, and from there to the dike road the yard behind the
  // player's house has a hedge of its own.
  west(EDGE.west, OUTER.north, TI_GARDEN.minZ);
  west(TI_GARDEN.minX, TI_GARDEN.minZ - BAMBOO, TI_GARDEN.maxZ);
  addBambooHedge(world, {
    x: (TI_GARDEN.minX + OUTER.west) / 2,
    z: TI_GARDEN.minZ - BAMBOO / 2,
    sizeX: OUTER.west - TI_GARDEN.minX,
    sizeZ: BAMBOO,
  });
  west(EDGE.west, HOME_YARD.maxZ, ROADSIDE.north);
  addBambooHedge(world, {
    x: (EDGE.west - NORTH_VIEW) / 2,
    z: north,
    sizeX: -NORTH_VIEW - EDGE.west,
    sizeZ: BAMBOO,
  });
  addBambooHedge(world, {
    x: (EDGE.east + FENCE + NORTH_VIEW) / 2,
    z: north,
    sizeX: EDGE.east + FENCE - NORTH_VIEW,
    sizeZ: BAMBOO,
  });
}

/**
 * The front of the hamlet and the dike road outside it: bamboo either side of the village gate,
 * the tea stall, the fences that look out over the paddies, and everything that keeps the player
 * out of the fields.
 */
export function buildFront(world: WorldBuilder): void {
  const front = (EDGE.south - BAMBOO + EDGE.south) / 2;
  for (const side of [-1, 1]) {
    addBambooHedge(world, {
      x: (side * (GATE_HALF_WIDTH + EDGE.east)) / 2,
      z: front,
      sizeX: EDGE.east - GATE_HALF_WIDTH,
      sizeZ: BAMBOO,
    });
  }
  // East and north: woven bamboo, and the paddies beyond. At the end of the cross lane one goes
  // through to the lane of the friends.
  const east = EDGE.east + FENCE / 2;
  viewFence(world, run(east, EDGE.north, east, LANE_GAP.z - LANE_GAP.half));
  viewFence(world, run(east, LANE_GAP.z + LANE_GAP.half, east, ROADSIDE.north));
  // In the middle of the northern one is the gap by which the path through the fields sets out.
  const north = EDGE.north - FENCE / 2;
  viewFence(world, run(-NORTH_VIEW, north, BACK_GAP.x - BACK_GAP.half, north));
  viewFence(world, run(BACK_GAP.x + BACK_GAP.half, north, NORTH_VIEW, north));
  for (const side of [-1, 1]) {
    const post = { x: BACK_GAP.x + side * (BACK_GAP.half + 0.05), z: north };
    addArecaPalm(world, { ...post, yaw: side, height: 5.4 + side * 0.3 });
  }

  addTeaStall(world, { x: -8, z: 0.4 + TEA_STALL_DEPTH / 2, yaw: FACING.south });
  buildWorkStall(world, DEPOT);
  addTree(world, { x: 9, z: 1.5, scale: 1.7, solid: true });
  addStoneBench(world, { x: 6.7, z: 2.6, yaw: FACING.south });
  addNoticeBoard(world, { ...NOTICE_BOARD, yaw: FACING.south });
  // Read from the road: the river and the communal house to the west, market and sea to the east.
  addSignpost(world, {
    x: 3.3,
    z: 3,
    yaw: FACING.south,
    arms: [
      { text: 'ĐÌNH LÀNG', towards: 'left' },
      { text: 'SÔNG', towards: 'left' },
      { text: 'CHỢ', towards: 'right' },
      { text: 'BIỂN', towards: 'right' },
    ],
  });
}

/**
 * The dike road where it runs on between the paddies, from the river to the far side of the
 * market: a fence along its north side wherever nothing else stands there, open to the paddies on
 * its south side, and trees on the verge; at its east end it runs out into the dune. Built as two
 * halves, west and east of the hamlet, so that the one behind the camera is not drawn.
 */
export function buildRoad(world: WorldBuilder, side: 'west' | 'east'): void {
  const west = side === 'west';
  // North of it: a fence between the meadow, the hamlet and the market, and beyond the market,
  // with a gap at either end of the way round the fields.
  const stretches = west
    ? [
        [MEADOW.east - FENCE, LOOP_WEST - WAY_GAP] as const,
        [LOOP_WEST + WAY_GAP, OUTER.west] as const,
      ]
    : [
        // Between the hamlet and the market it opens towards the lane of the friends, and towards
        // the village hall.
        [HALL_YARD.minX - FENCE / 2, HALL_GATE.x - HALL_GATE.half] as const,
        [HALL_GATE.x + HALL_GATE.half, MARKET.west + FENCE] as const,
        [MARKET.east - FENCE, LOOP_EAST - WAY_GAP] as const,
        // Farther out the road runs open between the fields.
        [LOOP_EAST + WAY_GAP, LOOP_EAST + 11.8] as const,
      ];
  for (const [from, to] of stretches) {
    viewFence(world, run(from, ROADSIDE_FENCE, to, ROADSIDE_FENCE));
  }
  for (const [x, scale] of ROADSIDE_TREES) {
    if (x < 0 !== west) continue;
    addTree(world, { x, z: (ROAD.south + DITCH.north) / 2 + 0.15, scale, solid: true });
  }
}
