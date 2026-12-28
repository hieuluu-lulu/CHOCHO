import { PALETTE } from '../../../data/palette';
import { addBicycle } from '../kit/bicycle';
import { addClassroom } from '../kit/classroom';
import { addFlagpole } from '../kit/flagpole';
import { addFlameTree } from '../kit/flameTree';
import { addNoticeBoard } from '../kit/noticeBoard';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addTree } from '../kit/plants';
import { addPottedPlant, addStoneBench, addStool } from '../kit/props';
import { addHopscotch, addNameGate, addSchoolDrum, addSchoolhouse } from '../kit/schoolhouse';
import { addSignpost } from '../kit/signs';
import { addLoudspeakers, addVillageHall, addVolleyballNet } from '../kit/villageHall';
import { addFence, type BuildersOf } from '../neighborhood/compounds';
import { FACING, ROADSIDE_FENCE } from '../neighborhood/layout';
import type { WorldBuilder } from '../WorldBuilder';
import {
  CLASSROOM_ORIGIN,
  DRUM_STOOL,
  HOPSCOTCH,
  OPEN_CLASSROOM,
  READING_BENCH,
} from './schoolPlan';
import {
  CLASSROOM_WING,
  CLASSROOMS,
  HALL,
  HALL_GATE,
  HALL_YARD,
  SCHOOL,
  SCHOOL_DRUM,
  SCHOOL_GATE,
} from './civicLayout';

const GATE_PILLAR = 0.6;

/** The village hall: its name over the porch, a yard with a net to play over, flag and horns. */
export function buildVillageHall(world: WorldBuilder): void {
  addVillageHall(world, { ...HALL, yaw: FACING.south });
  addFlagpole(world, { x: 38, z: -7.4 });
  addVolleyballNet(world, { x: 31.4, z: -3.4 });
  addLoudspeakers(world, { x: 26, z: 1.4 });
  addNoticeBoard(world, { x: 37.4, z: 1.9, yaw: FACING.south });
  addStoneBench(world, { x: 40, z: -3.4, yaw: FACING.west });
  addStoneBench(world, { x: 40, z: -0.6, yaw: FACING.west });
  for (const side of [-1, 1]) {
    addPottedPlant(world, { x: HALL.x + side * 6.3, z: -9.4, kind: side < 0 ? 'bush' : 'spiky' });
    addFence(
      world,
      'brick',
      HALL.x + side * 8.4,
      HALL_YARD.minZ + 1,
      HALL.x + side * 8.4,
      ROADSIDE_FENCE - 0.2,
    );
    addArecaPalm(world, {
      x: HALL_GATE.x + side * (HALL_GATE.half + 0.7),
      z: 1.7,
      yaw: side,
      height: 6.2 + side * 0.3,
    });
  }
  addBicycle(world, { x: 26, z: -8.8, yaw: 0.2, color: PALETTE.plasticBlue });
  addBicycle(world, { x: 26.8, z: -8.9, yaw: 0.1, color: PALETTE.plasticRed });
  addBananaPlant(world, { x: 25.6, z: -20.6, yaw: 0.8, scale: 1.6, solid: true });
  addTree(world, { x: 39.6, z: -22, scale: 1.7, solid: true });
}

/** Trường làng: two rows of classrooms round a yard with flame trees, the flag and the drum. */
export function buildSchool(world: WorldBuilder, open: BuildersOf): void {
  addSchoolhouse(world, { ...CLASSROOMS, yaw: FACING.south });
  addClassroom(open(OPEN_CLASSROOM).room, CLASSROOM_ORIGIN);
  addSchoolhouse(world, { ...CLASSROOM_WING, yaw: FACING.west });
  addFlagpole(world, { x: SCHOOL_GATE.x, z: -11, height: 8.4 });
  addSchoolDrum(world, { ...SCHOOL_DRUM, yaw: FACING.south });

  const { minX: west, maxX: east, minZ: north } = SCHOOL;
  const south = ROADSIDE_FENCE - 0.4;
  const gate = SCHOOL_GATE.half + GATE_PILLAR;
  addNameGate(world, {
    x: SCHOOL_GATE.x,
    z: south,
    yaw: FACING.south,
    width: SCHOOL_GATE.half * 2,
    text: 'TRƯỜNG LÀNG',
    board: PALETTE.plasticBlue,
  });
  addFence(world, 'brick', west, south, SCHOOL_GATE.x - gate, south);
  addFence(world, 'brick', SCHOOL_GATE.x + gate, south, east, south);
  addFence(world, 'brick', west, north, west, south - 0.15);
  addFence(world, 'brick', east, north, east, south - 0.15);
  addFence(world, 'brick', west + 0.15, north, east - 0.15, north);

  for (const [x, z, scale] of [
    [123.4, -9.6, 1.05],
    [124.6, -1.8, 0.95],
    [141.4, -4.4, 1],
  ] as const) {
    addFlameTree(world, { x, z, scale });
  }
  addStool(world, { ...DRUM_STOOL, color: PALETTE.plasticRed });
  addStoneBench(world, { ...READING_BENCH, yaw: FACING.south });
  addStoneBench(world, { x: 126.4, z: -1.8, yaw: FACING.east });
  addStoneBench(world, { x: 139.6, z: -4.4, yaw: FACING.west });
  addHopscotch(world, HOPSCOTCH);
  addHopscotch(world, { x: 137.4, z: -9.4 });
  [PALETTE.plasticRed, PALETTE.plasticBlue, PALETTE.accentTurquoise, PALETTE.gold].forEach(
    (color, index) => {
      addBicycle(world, { x: 119.4, z: -12.6 + index * 0.8, yaw: Math.PI / 2, color });
    },
  );
  for (const side of [-1, 1]) {
    addPottedPlant(world, { x: SCHOOL_GATE.x + side * 3.2, z: -12.4, kind: 'bush' });
  }
  addArecaPalm(world, { x: 119.4, z: 0.6, height: 6.6 });
  addArecaPalm(world, { x: 151.6, z: 0.8, yaw: 2, height: 7 });
  addSignpost(world, {
    x: 117.4,
    z: 3.7,
    yaw: FACING.south,
    arms: [{ text: 'TRƯỜNG HỌC', towards: 'right' }],
  });
}
