import type { Group } from 'three';
import { PALETTE } from '../../data/palette';
import { YARD_POLE } from './buildPracticeYard';
import { addHouse, type HouseOptions } from './kit/houses';
import { addBananaPlant } from './kit/banana';
import { addTree } from './kit/plants';
import { addUtilityPole, addWires } from './kit/utilities';
import type { SurfaceMaterials } from './surfaces';
import { WorldBuilder } from './WorldBuilder';

const FACING_EAST = -Math.PI / 2;
const FACING_WEST = Math.PI / 2;
const DEPTH = 7;

type Look = readonly [width: number, floors: number, wall: string, flat?: boolean];
type Row = readonly [along: number, ...Look];

/** Houses around the yard, each facing it. `along` runs parallel to the yard wall. */
const LEFT: readonly Row[] = [
  [3, 6, 2, PALETTE.limewash],
  [10, 5, 3, PALETTE.wallMint, true],
  [16.5, 6.5, 1, PALETTE.sunlitCream],
  [23.5, 5, 2, PALETTE.wallPink, true],
];
const RIGHT: readonly Row[] = [
  [2.5, 5, 3, PALETTE.wallBlue, true],
  [9, 6.5, 1, PALETTE.limewash],
  [15.5, 5, 2, PALETTE.wallWhite],
  [22.5, 6, 2, PALETTE.wallMint, true],
];
const BACK: readonly Row[] = [
  [-8.5, 6, 2, PALETTE.sunlitCream],
  [-1.5, 5, 3, PALETTE.wallPink, true],
  [5, 6.5, 1, PALETTE.limewash],
  [11.5, 5, 2, PALETTE.wallBlue],
];
/** The street beyond the gate. */
const STREET: readonly (readonly [x: number, z: number, yaw: number, ...Look])[] = [
  [-8.5, -15, FACING_EAST, 6, 2, PALETTE.limewash],
  [8.5, -14, FACING_WEST, 5, 3, PALETTE.wallMint, true],
  [-8.5, -23, FACING_EAST, 6, 1, PALETTE.sunlitCream],
  [8.5, -21.5, FACING_WEST, 6, 2, PALETTE.wallPink],
];

const TREES: readonly (readonly [x: number, z: number, scale: number])[] = [
  [-13.2, 6.6, 1],
  [-13.4, 20, 1.2],
  [14, 12.4, 1.1],
  [13.5, 19.4, 0.9],
  [-4.8, 25.2, 1.15],
  [8.3, 25, 1],
  [-16.8, -6.5, 1.25],
  [16.6, -7.2, 1.05],
  [-13.5, -10.5, 0.9],
  [4.6, -27, 1.2],
];
/** Tall enough to show above the walls, and far enough out that no leaf reaches the play area. */
const BANANAS: readonly (readonly [x: number, z: number, yaw: number])[] = [
  [-15, -2.2, 0.3],
  [15, -2.4, 1.1],
];
const BANANA_SCALE = 1.6;
/** Poles outside the walls; wires run from the yard's pole to the first two. */
const POLES: readonly (readonly [x: number, z: number])[] = [
  [12.3, 12.7],
  [-12.3, 18.2],
  [12.3, -7],
];

/**
 * Backdrop beyond the yard walls: houses, trees, banana plants, poles and wires. Nothing here has
 * collision, so everything below head height has to stay outside the yard's bounds.
 */
export function buildSurroundings(materials: SurfaceMaterials): Group {
  const world = new WorldBuilder();
  const house = (x: number, z: number, yaw: number, look: Look): void => {
    const [width, floors, wall, flat = false] = look;
    const options: HouseOptions = {
      x,
      z,
      yaw,
      width,
      depth: DEPTH,
      floors,
      wall,
      roof: flat ? 'flat' : 'gable',
    };
    addHouse(world, options);
  };

  for (const [along, ...row] of LEFT) house(-16.5, along, FACING_EAST, row);
  for (const [along, ...row] of RIGHT) house(16.5, along, FACING_WEST, row);
  for (const [along, ...row] of BACK) house(along, 28, 0, row);
  for (const [x, z, yaw, ...row] of STREET) house(x, z, yaw, row);

  for (const [x, z, scale] of TREES) addTree(world, { x, z, scale });
  for (const [x, z, yaw] of BANANAS) addBananaPlant(world, { x, z, yaw, scale: BANANA_SCALE });

  for (const [x, z] of POLES) addUtilityPole(world, { x, z, yaw: Math.PI / 2, solid: false });
  const [first, second, third] = POLES;
  if (first && second && third) {
    addWires(world, second, YARD_POLE);
    addWires(world, YARD_POLE, first);
    addWires(world, first, third);
  }

  return world.build('surroundings', materials, { castShadow: false });
}
