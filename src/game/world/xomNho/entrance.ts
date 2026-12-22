import { PALETTE } from '../../../data/palette';
import { ALLEYS } from '../../../data/xomNho';
import { addBicycle } from '../kit/bicycle';
import {
  addBin,
  addHedgeWall,
  addParasol,
  addPottedPlant,
  addStoneBench,
  addStool,
  addTeaTable,
} from '../kit/props';
import { addNoticeBoard } from '../kit/street';
import { addTree } from '../kit/trees';
import { addVillageGate } from '../kit/villageGate';
import { addWall } from '../kit/walls';
import { FACING, type BuildContext } from './context';

const WALL = 0.3;
/** Outer edge of the gate's pillar bases. */
const GATE_HALF_WIDTH = 2.85;

/**
 * The way in: a small forecourt off the main road, the village gate, and the long wall that closes
 * the neighborhood to the south. Inside the gate, the junction with its notice board.
 */
export function buildEntrance({ level, signs }: BuildContext): void {
  const world = level.chunk('entrance');
  const { plaza, lower } = ALLEYS;
  addVillageGate(world, signs.gateName);

  // South wall of the neighborhood, on both sides of the gate.
  for (const side of [-1, 1]) {
    const length = lower.maxX - GATE_HALF_WIDTH;
    addWall(world, { x: side * (GATE_HALF_WIDTH + length / 2), z: 0, sizeX: length, sizeZ: WALL });
    // Walls of the forecourt; a tall hedge shuts it off from the road.
    const depth = plaza.maxZ - plaza.minZ + 0.6;
    addWall(world, {
      x: side * (plaza.maxX + WALL / 2),
      z: plaza.minZ + depth / 2,
      sizeX: WALL,
      sizeZ: depth,
      color: PALETTE.sunlitCream,
    });
  }
  addHedgeWall(world, { x: 0, z: plaza.maxZ + 0.45, length: plaza.maxX * 2 });

  // Forecourt: shade trees by the gate and a tea stall under a parasol.
  addTree(world, { x: -5.2, z: 1.7, trunk: 2.9, crown: 2.3, kind: 'shade', planter: 'square' });
  addTree(world, { x: 5.2, z: 1.7, trunk: 3.1, crown: 2.1, kind: 'shade', planter: 'square' });
  addParasol(world, { x: -5, z: 8.6, color: PALETTE.plasticRed });
  addTeaTable(world, { x: -4.3, z: 8.9, color: PALETTE.plasticRed });
  addStool(world, { x: -3.5, z: 8.6, color: PALETTE.plasticBlue });
  addStool(world, { x: -4.5, z: 9.8, yaw: 0.5, color: PALETTE.plasticRed });
  addStool(world, { x: -5.6, z: 9.5, yaw: 1.1, color: PALETTE.plasticBlue });
  addBicycle(world, { x: 6.25, z: 4.6, yaw: 0.06, color: PALETTE.plasticBlue });
  addBin(world, { x: 6.4, z: 10.4, yaw: FACING.west });
  addPottedPlant(world, { x: 3.6, z: 0.75, kind: 'spiky' });
  addPottedPlant(world, { x: -3.6, z: 0.75, kind: 'bush' });

  // Junction inside the gate.
  addNoticeBoard(world, {
    x: 8,
    z: -0.42,
    notes: [signs.noteA, signs.lostCat, signs.noteB, signs.noteA],
  });
  world.place({ x: 4.3, z: -0.16 }, (prop) => {
    prop.sign(signs.alleyLower, 0.9, 0.28, { y: 1.95 });
  });
  addStoneBench(world, { x: -12.5, z: -0.5 });
  addPottedPlant(world, { x: -9.2, z: -0.55, kind: 'bush' });
  addPottedPlant(world, { x: -18.5, z: -0.55, kind: 'spiky' });
  addPottedPlant(world, { x: 13.5, z: -0.55, kind: 'spiky' });
  addPottedPlant(world, { x: 20.4, z: -0.55, kind: 'bush' });
  addBicycle(world, { x: 17, z: -0.75, yaw: FACING.west, color: PALETTE.plasticRed });
}
