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
import { COUNTRY_LANDSCAPE, COUNTRY_PADDIES } from '../countryside/fields';
import { LAKE } from '../countryside/eastLayout';
import { COUNTRY_EDGE, COUNTRY_WATER, PLANTING_CLEARING } from '../countryside/layout';
import { area, DITCH, FACING, LAND, MEADOW, ROAD } from './layout';

/** Where the paddies end south of the roadside fence. */
const ROADSIDE = ROAD.north - 0.5;
/** The bank of the river. Its other bank is lost in the haze. */
const RIVER = MEADOW.west;
/** The plots this near to where people go have rows of rice; the others are flat colour. */
const NEARBY = 16;

/** Rice stands where the land lies as low as a paddy: not on a way or its banks. */
const RICE_LEVEL = -0.02;
/** And not where the player is to plant it. */
const isToBePlanted = (x: number, z: number): boolean =>
  x > PLANTING_CLEARING.minX &&
  x < PLANTING_CLEARING.maxX &&
  z > PLANTING_CLEARING.minZ &&
  z < PLANTING_CLEARING.maxZ;

/**
 * Paddies round everything, those in the north to be walked among; the ditch along the dike road,
 * the canals of the fields, and the river in the west.
 */
export const NEIGHBORHOOD_PADDIES: PaddyPlan = {
  regions: [
    // South of the ditch, all along the road.
    { ...area(RIVER + 0.8, DITCH.south + 0.3, LAND.maxX, LAND.maxZ), rows: 'z' },
    // Beyond the canals that close the fields in the north and in the east.
    { ...area(RIVER + 14, LAND.minZ, LAND.maxX, COUNTRY_EDGE.minZ - 0.5), rows: 'z' },
    { ...area(COUNTRY_EDGE.maxX + 0.5, COUNTRY_EDGE.minZ, LAND.maxX, ROADSIDE), rows: 'x' },
  ],
  detailed: area(
    RIVER,
    COUNTRY_EDGE.minZ - NEARBY,
    COUNTRY_EDGE.maxX + NEARBY,
    DITCH.south + NEARBY,
  ),
  fields: COUNTRY_PADDIES,
  isOpen: (x, z) => COUNTRY_LANDSCAPE.heightAt(x, z) < RICE_LEVEL && !isToBePlanted(x, z),
  water: [
    ...COUNTRY_WATER,
    { ...LAKE, round: true },
    area(RIVER, DITCH.north, LAND.maxX, DITCH.south),
    area(LAND.minX, LAND.minZ, RIVER, LAND.maxZ),
  ],
};

type Spot = readonly [x: number, z: number];

/** Other hamlets across the fields: a house facing the paddies, in its bamboo and palms. */
const HAMLETS: readonly (readonly [x: number, z: number, yaw: number, wall: string])[] = [
  [-41, 47, FACING.north, PALETTE.limewash],
  [35, 55, FACING.north, PALETTE.wallWhite],
  [286, -46, FACING.west, PALETTE.sunlitCream],
  [290, -122, FACING.west, PALETTE.wallWhite],
  [122, -210, FACING.south, PALETTE.wallMint],
  [204, -208, FACING.south, PALETTE.sunlitCream],
  [150, 46, FACING.north, PALETTE.limewash],
  [214, 52, FACING.north, PALETTE.wallWhite],
  [-34, -207, FACING.south, PALETTE.limewash],
  [44, -212, FACING.south, PALETTE.wallBlue],
  [80, 44, FACING.north, PALETTE.wallMint],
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
  [-52, 18.4, 1],
  [58.6, 16.2, 3.6],
  [60, 17, 4.1],
  [96, 17.4, 0.9],
];
const BANANAS: readonly Spot[] = [
  [-15.5, DITCH.south + 0.35],
  [17.8, DITCH.south + 0.35],
  [-57.6, DITCH.south + 0.4],
  [47.4, DITCH.south + 0.35],
  [71, DITCH.south + 0.4],
];
/** Along the dike road where it runs on, out of reach. */
const ROADSIDE_TREES: readonly (readonly [x: number, z: number, scale: number])[] = [
  [-46, 12.6, 1.4],
  [24, 12.7, 1.3],
  [63, 12.6, 1.5],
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
