import { PALETTE } from '../../../data/palette';
import { addBambooHedge } from '../kit/bamboo';
import { addBicycle } from '../kit/bicycle';
import { addBambooFence } from '../kit/hedges';
import { addNoticeBoard } from '../kit/noticeBoard';
import { addTree } from '../kit/plants';
import { addPoleBarrier } from '../kit/poleBarrier';
import { addStoneBench } from '../kit/props';
import { addTeaStall, TEA_STALL_DEPTH } from '../kit/teaStall';
import type { WallFootprint } from '../kit/walls';
import type { WorldBuilder } from '../WorldBuilder';
import {
  BAMBOO,
  DITCH,
  EDGE,
  FACING,
  FENCE,
  FENCE_HEIGHT,
  GATE_HALF_WIDTH,
  ROAD,
  run,
} from './layout';
import { NOTICE_BOARD } from './neighborhoodPlay';

/** Higher than anybody ever gets. */
const CEILING = 14;
/** The back lane looks out over the paddies between these two lines. */
export const NORTH_VIEW = 9;
/** Where the bamboo along the dike road stops, either side of the road. */
const ROADSIDE = { north: ROAD.north - 0.2, south: ROAD.south + 0.2 } as const;
const OUTER = { west: EDGE.west - BAMBOO, north: EDGE.north - BAMBOO } as const;

/**
 * An invisible barrier that nobody passes. The camera does: beyond it lie the paddies, which are
 * there to be looked at. `from` is its underside.
 */
function seal(world: WorldBuilder, { x, z, sizeX, sizeZ }: WallFootprint, from = 0): void {
  world.place({ x, z }, (prop) => prop.barrierBox(sizeX, CEILING - from, sizeZ, { y: from }));
}

/** A bamboo fence that can be seen over but not crossed. */
function viewFence(world: WorldBuilder, footprint: WallFootprint): void {
  addBambooFence(world, { ...footprint, height: FENCE_HEIGHT });
  seal(world, footprint, FENCE_HEIGHT);
}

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
    // The dike road runs on between the paddies; a pole across it is as far as anyone goes.
    const across = (ROADSIDE.north + ROADSIDE.south) / 2;
    const width = ROADSIDE.south - ROADSIDE.north;
    addPoleBarrier(world, { x: side * (EDGE.east - 0.8), z: across, yaw: Math.PI / 2, width });
    seal(world, { x: side * (EDGE.east - 0.1), z: across, sizeX: 0.4, sizeZ: width });
    addBambooHedge(world, {
      x: side * (EDGE.east + BAMBOO / 2),
      z: (ROADSIDE.south + DITCH.north) / 2,
      sizeX: BAMBOO,
      sizeZ: DITCH.north - ROADSIDE.south,
    });
  }
  // East and north: woven bamboo, and the paddies beyond.
  const east = EDGE.east + FENCE / 2;
  viewFence(world, run(east, EDGE.north, east, ROADSIDE.north));
  const north = EDGE.north - FENCE / 2;
  viewFence(world, run(-NORTH_VIEW, north, NORTH_VIEW, north));
  // South of the road: the ditch.
  seal(world, { x: 0, z: DITCH.north + 0.1, sizeX: (EDGE.east + BAMBOO) * 2, sizeZ: 0.4 });

  addTeaStall(world, { x: -8, z: 0.4 + TEA_STALL_DEPTH / 2, yaw: FACING.south });
  addBicycle(world, { x: -4.7, z: 2.5, yaw: 0.4, color: PALETTE.accentTurquoise });
  addTree(world, { x: 9, z: 1.5, scale: 1.7, solid: true });
  addStoneBench(world, { x: 6.7, z: 2.6, yaw: FACING.south });
  addNoticeBoard(world, { ...NOTICE_BOARD, yaw: FACING.south });
}
