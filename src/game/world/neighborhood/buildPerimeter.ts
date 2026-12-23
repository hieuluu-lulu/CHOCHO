import { addBambooHedge } from '../kit/bamboo';
import { addNoticeBoard } from '../kit/noticeBoard';
import { addTree } from '../kit/plants';
import { addSignpost } from '../kit/signs';
import { addPoleBarrier } from '../kit/poleBarrier';
import { addStoneBench } from '../kit/props';
import { addTeaStall, TEA_STALL_DEPTH } from '../kit/teaStall';
import type { WorldBuilder } from '../WorldBuilder';
import { seal, viewFence } from './barriers';
import {
  BAMBOO,
  DITCH,
  EDGE,
  FACING,
  FENCE,
  GATE_HALF_WIDTH,
  MARKET,
  MEADOW,
  ROAD,
  ROAD_END,
  ROADSIDE_FENCE,
  run,
} from './layout';
import { NOTICE_BOARD } from './neighborhoodPlay';

/** The back lane looks out over the paddies between these two lines. */
export const NORTH_VIEW = 9;
/** Where the bamboo along the dike road stops, either side of the road. */
const ROADSIDE = { north: ROAD.north - 0.2, south: ROAD.south + 0.2 } as const;
const OUTER = { west: EDGE.west - BAMBOO, north: EDGE.north - BAMBOO } as const;
/** Trees on the verge between the dike road and the ditch, where it runs between the paddies. */
const ROADSIDE_TREES: readonly (readonly [x: number, scale: number])[] = [
  [-66.5, 1.5],
  [-37.4, 1.6],
  [-30.2, 1.5],
  [30.8, 1.6],
  [37.6, 1.5],
  [52.4, 1.5],
  [79.5, 1.6],
];

/**
 * The bamboo hedge west and north of the hamlet. The sun stands in the south-east, so its shadow
 * falls away from the lanes and it does not need to cast one.
 */
export function buildBambooRing(world: WorldBuilder): void {
  const west = (OUTER.west + EDGE.west) / 2;
  const north = (OUTER.north + EDGE.north) / 2;
  addBambooHedge(world, {
    x: west,
    z: (OUTER.north + ROADSIDE.north) / 2,
    sizeX: BAMBOO,
    sizeZ: ROADSIDE.north - OUTER.north,
  });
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
  // East and north: woven bamboo, and the paddies beyond.
  const east = EDGE.east + FENCE / 2;
  viewFence(world, run(east, EDGE.north, east, ROADSIDE.north));
  const north = EDGE.north - FENCE / 2;
  viewFence(world, run(-NORTH_VIEW, north, NORTH_VIEW, north));

  addTeaStall(world, { x: -8, z: 0.4 + TEA_STALL_DEPTH / 2, yaw: FACING.south });
  addTree(world, { x: 9, z: 1.5, scale: 1.7, solid: true });
  addStoneBench(world, { x: 6.7, z: 2.6, yaw: FACING.south });
  addNoticeBoard(world, { ...NOTICE_BOARD, yaw: FACING.south });
  // Read from the road: the river lies to the west, the market to the east.
  addSignpost(world, {
    x: 3.3,
    z: 3,
    yaw: FACING.south,
    arms: [
      { text: 'SÔNG', towards: 'left' },
      { text: 'CHỢ', towards: 'right' },
    ],
  });
}

/**
 * The dike road where it runs on between the paddies, from the river to the far side of the
 * market: a fence along its north side wherever nothing else stands there, the ditch along its
 * south side, trees on the verge, and at its east end the poles that close it. Built as two
 * halves, west and east of the hamlet, so that the one behind the camera is not drawn.
 */
export function buildRoad(world: WorldBuilder, side: 'west' | 'east'): void {
  const west = side === 'west';
  if (west) {
    // South of the road: the ditch, all the way.
    const length = ROAD_END.east - ROAD_END.west + 4;
    const middle = (ROAD_END.east + ROAD_END.west) / 2;
    seal(world, { x: middle, z: DITCH.north + 0.1, sizeX: length, sizeZ: 0.4 });
  }
  // North of it: a fence between the meadow, the hamlet and the market, and beyond the market.
  const stretches = west
    ? [[MEADOW.east - FENCE, OUTER.west] as const]
    : [
        [EDGE.east + FENCE, MARKET.west + FENCE] as const,
        [MARKET.east - FENCE, ROAD_END.east + BAMBOO] as const,
      ];
  for (const [from, to] of stretches) {
    viewFence(world, run(from, ROADSIDE_FENCE, to, ROADSIDE_FENCE));
  }
  for (const [x, scale] of ROADSIDE_TREES) {
    if (x < 0 !== west) continue;
    addTree(world, { x, z: (ROAD.south + DITCH.north) / 2 + 0.15, scale, solid: true });
  }
  if (west) return;

  // The east end: a pole across the road is as far as anyone goes.
  const across = (ROADSIDE.north + ROADSIDE.south) / 2;
  const width = ROADSIDE.south - ROADSIDE.north;
  addPoleBarrier(world, { x: ROAD_END.east - 0.4, z: across, yaw: Math.PI / 2, width });
  const shut = DITCH.north + 0.3 - ROADSIDE_FENCE;
  seal(world, { x: ROAD_END.east + 0.2, z: ROADSIDE_FENCE + shut / 2, sizeX: 0.4, sizeZ: shut });
  addBambooHedge(world, {
    x: ROAD_END.east + BAMBOO / 2,
    z: (ROADSIDE.south + DITCH.north) / 2,
    sizeX: BAMBOO,
    sizeZ: DITCH.north - ROADSIDE.south,
  });
}
