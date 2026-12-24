import type { Group } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { PaddyField, PaddyPlan } from '../createPaddies';
import { addBambooClump } from '../kit/bamboo';
import { addCountryHouse } from '../kit/countryHouse';
import { addArecaPalm } from '../kit/palms';
import { seedAt } from '../kit/variation';
import type { SurfaceMaterials } from '../surfaces';
import { cutPlots, type PaddyRegion } from '../paddy/paddyPlots';
import { WorldBuilder } from '../WorldBuilder';
import { COUNTRY_LANDSCAPE, COUNTRY_PADDIES } from '../countryside/fields';
import { LAKE } from '../countryside/eastLayout';
import { COUNTRY_EDGE, COUNTRY_WATER, PLANTING_CLEARING } from '../countryside/layout';
import { area, FACING, LAND, MEADOW, ROAD } from './layout';

/** Where the paddies end south of the roadside fence. */
const ROADSIDE = ROAD.north - 0.5;
/** The bank of the river. Its other bank is lost in the haze. */
const RIVER = MEADOW.west;
/** Rice stands where the land lies as low as a paddy: not on a way or its banks. */
const RICE_LEVEL = -0.02;
/** Beyond the country there are no ways to keep clear of. */
const isBeyond = (x: number, z: number): boolean =>
  z > COUNTRY_EDGE.maxZ || z < COUNTRY_EDGE.minZ || x > COUNTRY_EDGE.maxX;
/** And not where the player is to plant it. */
const isToBePlanted = (x: number, z: number): boolean =>
  x > PLANTING_CLEARING.minX &&
  x < PLANTING_CLEARING.maxX &&
  z > PLANTING_CLEARING.minZ &&
  z < PLANTING_CLEARING.maxZ;

export function isRiceLand(x: number, z: number): boolean {
  if (isBeyond(x, z)) return true;
  return COUNTRY_LANDSCAPE.heightAt(x, z) < RICE_LEVEL && !isToBePlanted(x, z);
}

/** Fixes how the paddies that nobody gets to are cut up, and what grows in them. */
const BACKDROP_SEED = 77;

/** Paddies round everything. Each is a mesh of its own, so that what is far off is left out. */
const BEYOND: readonly (PaddyRegion & { readonly id: string })[] = [
  // Beyond the canal that closes the fields south of the road.
  ...[RIVER + 0.8, 24, 130, 240].map((minX, index, edges) => ({
    id: `beyond-${String(index + 1)}`,
    ...area(minX, COUNTRY_EDGE.maxZ + 0.5, edges[index + 1] ?? LAND.maxX, LAND.maxZ),
    rows: 'z' as const,
  })),
  // Beyond the canals that close the fields in the north and in the east.
  { id: 'north-1', ...area(RIVER + 14, LAND.minZ, 90, COUNTRY_EDGE.minZ - 0.5), rows: 'z' },
  { id: 'north-2', ...area(90, LAND.minZ, LAND.maxX, COUNTRY_EDGE.minZ - 0.5), rows: 'z' },
  {
    id: 'east',
    ...area(COUNTRY_EDGE.maxX + 0.5, COUNTRY_EDGE.minZ, LAND.maxX, ROADSIDE),
    rows: 'x',
  },
];

export const BACKDROP_PADDIES: readonly PaddyField[] = (() => {
  const random = createRandom(BACKDROP_SEED);
  return BEYOND.map((region) => ({
    id: region.id,
    plots: cutPlots(region, random),
  }));
})();

/**
 * All the paddies, those in the north to be walked among; the ditch along the dike road, the
 * canals of the fields, and the river in the west.
 */
export const NEIGHBORHOOD_PADDIES: PaddyPlan = {
  fields: [...BACKDROP_PADDIES, ...COUNTRY_PADDIES],
  isOpen: isRiceLand,
  water: [...COUNTRY_WATER, { ...LAKE, round: true }, area(LAND.minX, LAND.minZ, RIVER, LAND.maxZ)],
};

type Spot = readonly [x: number, z: number];

/** Other hamlets across the fields: a house facing the paddies, in its bamboo and palms. */
const HAMLETS: readonly (readonly [x: number, z: number, yaw: number, wall: string])[] = [
  [-41, 56, FACING.north, PALETTE.limewash],
  [35, 60, FACING.north, PALETTE.wallWhite],
  [286, -46, FACING.west, PALETTE.sunlitCream],
  [290, -122, FACING.west, PALETTE.wallWhite],
  [122, -210, FACING.south, PALETTE.wallMint],
  [204, -208, FACING.south, PALETTE.sunlitCream],
  [150, 55, FACING.north, PALETTE.limewash],
  [214, 58, FACING.north, PALETTE.wallWhite],
  [-34, -207, FACING.south, PALETTE.limewash],
  [44, -212, FACING.south, PALETTE.wallBlue],
  [80, 55, FACING.north, PALETTE.wallMint],
];
/** Bamboo around each of them, relative to the house and before it is turned. */
const HAMLET_BAMBOO: readonly Spot[] = [
  [-6.5, 4.5],
  [-4, 6.5],
  [0.5, 7],
  [4.5, 6.2],
  [7, 3.5],
];

/**
 * What lies beyond the canals: other hamlets across the fields. Nothing here has collision or
 * casts a shadow; nobody gets near it.
 */
export function buildBackdrop(materials: SurfaceMaterials): Group {
  const world = new WorldBuilder();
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
