import { CylinderGeometry, SphereGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { COURTYARD, VACANT_LOT } from '../../../data/xomNho';
import { addBicycle, addBikeShed } from '../kit/bicycle';
import {
  addBarrel,
  addBin,
  addBrickPile,
  addCrate,
  addSandHeap,
  addStoneBench,
  addStool,
  addTeaTable,
  addTire,
} from '../kit/props';
import { addBananaPlant, addTree } from '../kit/trees';
import { addBrickWall } from '../kit/walls';
import { FACING, type BuildContext } from './context';

const WALL = 0.3;
/** Openings in the lot's walls, as ranges along Z, where the footpath enters and leaves. */
const WEST_GAP = [-20, -17.8] as const;
const EAST_GAP = [-18.6, -16.4] as const;

/**
 * Unbuilt plot that people cut across: old brick walls with a gap on either alley, a worn path,
 * banana plants and builders' leftovers. The children's football pitch.
 */
export function buildVacantLot({ level, signs, random }: BuildContext): void {
  const world = level.chunk('vacant-lot');
  const { minX, maxX, minZ, maxZ } = VACANT_LOT;
  for (const [x, [gapStart, gapEnd]] of [
    [minX + WALL / 2, WEST_GAP],
    [maxX - WALL / 2, EAST_GAP],
  ] as const) {
    for (const [from, to] of [
      [minZ, gapStart],
      [gapEnd, maxZ],
    ] as const) {
      addBrickWall(world, { x, z: (from + to) / 2, sizeX: WALL, sizeZ: to - from }, random);
    }
  }

  // The path worn between the two gaps, as overlapping patches of bare earth.
  world.place({}, (prop) => {
    for (let step = 0; step <= 12; step += 1) {
      const t = step / 12;
      const patch = new CylinderGeometry(1, 1, 0.012, 7).scale(1.5 + (step % 3) * 0.3, 1, 1.1);
      prop.shape(patch, PALETTE.dirt, {
        x: minX + 0.6 + t * (maxX - minX - 1.2),
        y: 0.012,
        z: -18.9 + t * 1.4 + Math.sin(t * Math.PI) * 0.5,
        yaw: step * 0.7,
      });
    }
    // Goalposts of bamboo, low enough to hop over, and the ball left behind.
    for (const x of [10.6, 13.4]) {
      prop.solidCylinder(0.06, 1.05, { x, z: -23.2 });
      prop.cylinder(PALETTE.limewash, 0.045, 1.05, { x, z: -23.2, sides: 8 });
    }
    prop.solidBox(2.9, 0.1, 0.1, { x: 12, y: 0.98, z: -23.2 });
    prop.cylinder(PALETTE.limewash, 0.04, 2.9, { x: 12, y: 0.99, z: -23.2, sides: 8, yaw: 0 });
    prop.shape(new SphereGeometry(0.11, 10, 8), PALETTE.wallWhite, { x: 9.4, y: 0.11, z: -22.9 });
    prop.sign(signs.noDumping, 2.4, 0.55, { x: 8, y: 1.3, z: maxZ - 0.012 });
  });

  addBananaPlant(world, { x: 16.4, z: -21.8, yaw: 0.4, scale: 1.9 });
  addBananaPlant(world, { x: 17.8, z: -22.7, yaw: 1.7, scale: 2.1 });
  addBananaPlant(world, { x: 6.8, z: -15.5, yaw: 2.2, scale: 1.95 });
  addBrickPile(world, { x: 4.6, z: -22.9, yaw: 0.2 });
  addSandHeap(world, { x: 7.4, z: -22.4 });
  addTire(world, { x: 18.6, z: -15.2 });
  addTire(world, { x: 19.4, z: -15.6, yaw: 1 });
  addBarrel(world, { x: 20.6, z: -22.9 });
  addCrate(world, { x: 13.6, z: -14.9, size: 0.8, yaw: 0.3 });
}

/**
 * The shared courtyard at the top of the main alley: a flame tree in a round planter, the bicycle
 * shed, benches and a tea table in the shade.
 */
export function buildCourtyard({ level, signs }: BuildContext): void {
  const world = level.chunk('courtyard');
  const { minX, maxX, minZ } = COURTYARD;
  addTree(world, { x: 0, z: -38.5, trunk: 3.4, crown: 3.6, kind: 'flame', planter: 'round' });

  addBikeShed(world, {
    x: minX + 1.35,
    z: minZ + 2.9,
    yaw: FACING.east,
    width: 4.4,
    sign: signs.bikeParking,
  });
  for (const [index, color] of [
    PALETTE.plasticRed,
    PALETTE.accentTurquoise,
    PALETTE.limewash,
  ].entries()) {
    addBicycle(world, { x: minX + 1.25, z: minZ + 1.6 + index * 1.25, yaw: FACING.east, color });
  }

  addStoneBench(world, { x: maxX - 0.6, z: -33.8, yaw: FACING.west });
  addStoneBench(world, { x: maxX - 0.6, z: -43.4, yaw: FACING.west });
  addTeaTable(world, { x: 6.4, z: -34.6, color: PALETTE.plasticBlue });
  addStool(world, { x: 5.6, z: -34.5, color: PALETTE.plasticRed });
  addStool(world, { x: 7.1, z: -35.1, yaw: 0.7, color: PALETTE.plasticBlue });
  addBin(world, { x: minX + 0.6, z: -32.2, yaw: FACING.east });
  addBin(world, { x: minX + 0.6, z: -33, yaw: FACING.east });
  world.place({ x: -2.3, z: -31.02 }, (prop) => {
    prop.sign(signs.alleyUpper, 0.9, 0.28, { y: 1.7, yaw: Math.PI });
  });
}
