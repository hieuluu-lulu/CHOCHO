import type { Object3D } from 'three';
import { PALETTE } from '../../data/palette';
import type { SpawnPoint } from '../entities/Player/PlayerController';
import type { Bounds } from '../physics/CollisionWorld';
import type { Solid } from '../physics/Solid';
import {
  addBarrel,
  addCrate,
  addHedgePlanter,
  addPottedPlant,
  addStoneBench,
  addStool,
} from './kit/props';
import { addUtilityPole } from './kit/utilities';
import { addWall } from './kit/walls';
import type { SurfaceMaterials } from './surfaces';
import { WorldBuilder } from './WorldBuilder';

const HALF_WIDTH = 11;
const LENGTH = 22;
const WALL_HEIGHT = 2.2;
const WALL_THICKNESS = 0.3;
/** Half the width of the opening in the front wall; the village gate stands in it. */
const GATE_HALF_WIDTH = 2.8;

export const PRACTICE_YARD_SPAWN: SpawnPoint = { x: 0, y: 0, z: 13, yaw: 0 };

/** Walking a few meters out of the gate leaves the playable area. */
export const PRACTICE_YARD_BOUNDS: Bounds = { minX: -12, maxX: 12, minZ: -9, maxZ: 23 };

/** Where the yard's utility pole stands; the surroundings string their wires to it. */
export const YARD_POLE: readonly [x: number, z: number] = [3.6, 15];

/** A visible area and the collision shapes that belong to it. */
export interface BuiltArea {
  readonly object: Object3D;
  readonly solids: readonly Solid[];
}

/**
 * Walled yard behind the village gate for exercising movement and camera: a narrow alley, stairs to
 * a terrace, crates, a hedge planter and round obstacles. The Phase 03 neighborhood replaces it.
 */
export function buildPracticeYard(materials: SurfaceMaterials): BuiltArea {
  const world = new WorldBuilder();
  const wall = (x: number, z: number, sizeX: number, sizeZ: number, height = WALL_HEIGHT): void => {
    addWall(world, { x, z, sizeX, sizeZ, height });
  };

  // Perimeter.
  const frontWidth = HALF_WIDTH - GATE_HALF_WIDTH;
  for (const side of [-1, 1]) {
    wall(side * (GATE_HALF_WIDTH + frontWidth / 2), 0, frontWidth, WALL_THICKNESS);
    wall(side * HALF_WIDTH, LENGTH / 2, WALL_THICKNESS, LENGTH);
  }
  wall(0, LENGTH, HALF_WIDTH * 2, WALL_THICKNESS);

  // Alley along the right wall with a bend at its far end.
  wall(8.4, 11, WALL_THICKNESS, 12, 2.7);
  wall(6.6, 5.15, 3.3, WALL_THICKNESS, 2.7);

  // Stairs up to a terrace, every step below the walkable step height.
  for (let step = 0; step < 4; step += 1) {
    const height = 0.25 * (step + 1);
    world.place({ x: -8, z: 11.2 - step * 0.5 }, (prop) => {
      prop.solidBox(2, height, 0.5);
      prop.box(PALETTE.concrete, 2, height - 0.05, 0.5, {}, 'plaster');
      prop.box(PALETTE.stone, 2.04, 0.05, 0.54, { y: height - 0.05 }, 'plaster');
    });
  }
  world.place({ x: -8, z: 8 }, (prop) => {
    prop.solidBox(3, 1, 2.9);
    prop.box(PALETTE.white, 3, 0.9, 2.9, {}, 'brick');
    prop.box(PALETTE.stone, 3.08, 0.1, 2.98, { y: 0.9 }, 'plaster');
  });
  addPottedPlant(world, { x: -9.1, y: 1, z: 7, kind: 'bush' });

  // Crates that need a jump; the stack is out of reach without the single one.
  addCrate(world, { x: -4.4, z: 7, size: 0.9 });
  addCrate(world, { x: -5.4, z: 6.8, size: 1, height: 0.85, yaw: 0.2 });
  addCrate(world, { x: -5.4, y: 0.85, z: 6.8, size: 1, height: 0.85, yaw: 0.2 });

  // Angled and round obstacles to slide around.
  addHedgePlanter(world, { x: 4, z: 9.5, yaw: 0.6 });
  addUtilityPole(world, { x: YARD_POLE[0], z: YARD_POLE[1], yaw: Math.PI / 2, solid: true });
  addBarrel(world, { x: -4.5, z: 16 });

  // A place to sit by the left wall, and pots that keep to the edges.
  addStoneBench(world, { x: -10.55, z: 15.5, yaw: -Math.PI / 2 });
  addStool(world, { x: -9.4, z: 14.2, color: PALETTE.plasticRed });
  addStool(world, { x: -9.6, z: 16.9, yaw: 0.5, color: PALETTE.plasticBlue });
  addPottedPlant(world, { x: -3.5, z: 0.6, kind: 'bush' });
  addPottedPlant(world, { x: 3.5, z: 0.6, kind: 'spiky' });
  addPottedPlant(world, { x: -10.4, z: 21.4, kind: 'spiky' });
  addPottedPlant(world, { x: 10.35, z: 21.35, kind: 'bush' });

  return { object: world.build('practice-yard', materials), solids: world.solids };
}
