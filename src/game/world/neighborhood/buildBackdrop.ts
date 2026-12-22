import type { Group } from 'three';
import { PALETTE } from '../../../data/palette';
import type { PaddyPlan } from '../createPaddies';
import { addBambooClump } from '../kit/bamboo';
import { addCountryHouse } from '../kit/countryHouse';
import { addEgret, addScarecrow } from '../kit/fieldProps';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant, addTree } from '../kit/plants';
import { seedAt } from '../kit/variation';
import type { SurfaceMaterials } from '../surfaces';
import { WorldBuilder } from '../WorldBuilder';
import { area, BAMBOO, DITCH, EDGE, FACING, ROAD } from './layout';

/** How far the fields are laid out: to where the haze has swallowed everything. */
const FAR = 96;
/** The first paddies begin this far beyond a fence or the bamboo. */
const BANK = 0.9;
const NORTH = EDGE.north - BAMBOO - 0.4;
const EAST = EDGE.east + BANK;

/** Paddies on every side of the hamlet, and the ditch along the dike road. */
export const NEIGHBORHOOD_PADDIES: PaddyPlan = {
  regions: [
    { ...area(-FAR, DITCH.south + 0.3, FAR, FAR), rows: 'z' },
    { ...area(EAST, -FAR, FAR, ROAD.north - 0.5), rows: 'x' },
    { ...area(-FAR, -FAR, EAST, NORTH), rows: 'z' },
    { ...area(-FAR, NORTH, EDGE.west - BAMBOO - 0.5, ROAD.north - 0.5), rows: 'x' },
  ],
  detailed: area(EDGE.west - 1, EDGE.north - 14, EDGE.east + 16, DITCH.south + 15),
  water: [area(-FAR, DITCH.north, FAR, DITCH.south)],
};

type Spot = readonly [x: number, z: number];

/** Other hamlets across the fields: a house facing the paddies, in its bamboo and palms. */
const HAMLETS: readonly (readonly [x: number, z: number, yaw: number, wall: string])[] = [
  [-41, 47, FACING.north, PALETTE.limewash],
  [35, 55, FACING.north, PALETTE.wallWhite],
  [58, -13, FACING.west, PALETTE.sunlitCream],
  [53, -45, FACING.west, PALETTE.limewash],
  [-5, -82, FACING.south, PALETTE.wallBlue],
];
/** Bamboo around each of them, relative to the house and before it is turned. */
const HAMLET_BAMBOO: readonly Spot[] = [
  [-6.5, 4.5],
  [-4, 6.5],
  [0.5, 7],
  [4.5, 6.2],
  [7, 3.5],
];
const EGRETS: readonly (readonly [x: number, z: number, yaw: number])[] = [
  [7.2, 15.6, 0.6],
  [12.6, 19.8, 2.4],
  [13.8, 20.6, 2.9],
  [-18, 22, 4],
  [29.6, -27, 1.2],
  [31, -8.4, 5],
  [-3, -55, 3.3],
];
const BANANAS: readonly Spot[] = [
  [-15.5, DITCH.south + 0.35],
  [17.8, DITCH.south + 0.35],
  [-31, 1.4],
];
/** Along the dike road where it runs on, out of reach. */
const ROADSIDE_TREES: readonly (readonly [x: number, z: number, scale: number])[] = [
  [-29.5, 9.8, 1.3],
  [-41, 1.6, 1.5],
  [30.5, 1.7, 1.4],
  [43, 9.9, 1.2],
];

/**
 * What lies beyond the bamboo and the fences: a scarecrow and egrets in the paddies, banana
 * plants on the far bank of the ditch, and other hamlets across the fields. Nothing here has
 * collision or casts a shadow; nobody gets near it.
 */
export function buildBackdrop(materials: SurfaceMaterials): Group {
  const world = new WorldBuilder();
  addScarecrow(world, { x: -9.5, z: 17.4, yaw: 0.25 });
  for (const [x, z, yaw] of EGRETS) addEgret(world, { x, z, yaw });
  for (const [x, z] of BANANAS) addBananaPlant(world, { x, z, yaw: x, scale: 1.6 });
  for (const [x, z, scale] of ROADSIDE_TREES) addTree(world, { x, z, scale });

  for (const [x, z, yaw, wall] of HAMLETS) {
    world.within({ x, z, yaw }, () => {
      addCountryHouse(world, { width: 8.5, wall, solid: false });
      HAMLET_BAMBOO.forEach(([dx, dz], index) => {
        // Seeded by where the hamlet lies: the clumps stand at the same spots in each of them.
        const seed = seedAt(x, z, index);
        addBambooClump(world, { x: dx, z: dz, yaw: index * 1.3, scale: 1.1, solid: false, seed });
      });
      addArecaPalm(world, { x: -5.8, z: -3.4, height: 7 });
      addArecaPalm(world, { x: 6.2, z: -2.6, yaw: 2, height: 6.2 });
    });
  }
  return world.build('backdrop', materials, { castShadow: false });
}
