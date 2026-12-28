import type { Group } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { PaddyField, PaddyPlan } from '../createPaddies';
import { addBambooClump } from '../kit/bamboo';
import { addCountryHouse } from '../kit/countryHouse';
import type { HouseModelId } from '../kit/house/models';
import { addArecaPalm } from '../kit/palms';
import { seedAt } from '../kit/variation';
import type { SurfaceMaterials } from '../surfaces';
import { cutPlots, type PaddyRegion } from '../paddy/paddyPlots';
import { WorldBuilder } from '../WorldBuilder';
import { COUNTRY_LANDSCAPE, COUNTRY_PADDIES } from '../countryside/fields';
import { NO_RICE, SALT_HAMLET } from '../countryside/coastFields';
import {
  COUNTRY_EDGE,
  GROVE_EDGE,
  OWN_PADDY_CLEARING,
  PLANTING_CLEARING,
} from '../countryside/layout';
import { area, EAST_LAND, FACING, LAND, MEADOW } from './layout';

/** The river, from the bank to where the haze has swallowed it. */
export const RIVER = area(LAND.minX, LAND.minZ, MEADOW.west, LAND.maxZ);
/** Rice stands where the land lies as low as a paddy: not on a way or its banks. */
const RICE_LEVEL = -0.02;
/** Beyond the country there are no ways to keep clear of. */
const isBeyond = (x: number, z: number): boolean =>
  z > COUNTRY_EDGE.maxZ || z < COUNTRY_EDGE.minZ || x > COUNTRY_EDGE.maxX;
/** And not where the player is to plant it, for wages or for themselves. */
const isToBePlanted = (x: number, z: number): boolean =>
  [PLANTING_CLEARING, OWN_PADDY_CLEARING].some(
    ({ minX, maxX, minZ, maxZ }) => x > minX && x < maxX && z > minZ && z < maxZ,
  );

export function isRiceLand(x: number, z: number): boolean {
  if (isBeyond(x, z)) return true;
  return COUNTRY_LANDSCAPE.heightAt(x, z) < RICE_LEVEL && !isToBePlanted(x, z);
}

/** Fixes how the paddies that nobody gets to are cut up, and what grows in them. */
const BACKDROP_SEED = 77;

/** Paddies round everything. Each is a mesh of its own, so that what is far off is left out. */
const BEYOND: readonly (PaddyRegion & { readonly id: string })[] = [
  // Beyond the canal that closes the fields south of the road.
  ...[RIVER.maxX + 0.8, 24, 130].map((minX, index, edges) => ({
    id: `beyond-${String(index + 1)}`,
    ...area(minX, COUNTRY_EDGE.maxZ + 0.5, edges[index + 1] ?? NO_RICE.south, LAND.maxZ - 50),
    rows: 'z' as const,
  })),
  // Beyond the canal that closes the fields in the north. In the east, towards the sea, the
  // paddies give way to salt pans and ponds: see `coastFields.ts`.
  ...[90, 140].map((minX, index, edges) => ({
    id: `north-${String(index + 1)}`,
    ...area(minX, EAST_LAND.minZ, edges[index + 1] ?? NO_RICE.north, COUNTRY_EDGE.minZ - 0.5),
    rows: 'z' as const,
  })),
  // And round the wood of the egrets, as far as one sees from there.
  { id: 'grove-east', ...area(GROVE_EDGE.maxX + 0.5, EAST_LAND.minZ, 90, -175.5), rows: 'z' },
  ...[RIVER.maxX + 1, 0].map((minX, index, edges) => ({
    id: `grove-north-${String(index + 1)}`,
    ...area(minX, LAND.minZ, edges[index + 1] ?? GROVE_EDGE.maxX + 0.5, GROVE_EDGE.minZ - 0.5),
    rows: 'x' as const,
  })),
  { id: 'grove-far', ...area(GROVE_EDGE.maxX + 0.5, LAND.minZ, 140, EAST_LAND.minZ), rows: 'x' },
];

export const BACKDROP_PADDIES: readonly PaddyField[] = (() => {
  const random = createRandom(BACKDROP_SEED);
  return BEYOND.map((region) => ({
    id: region.id,
    plots: cutPlots(region, random),
  }));
})();

/**
 * All the paddies, those in the north to be walked among. The canals between them are
 * `inlandWaters.ts`.
 */
export const NEIGHBORHOOD_PADDIES: PaddyPlan = {
  fields: [...BACKDROP_PADDIES, ...COUNTRY_PADDIES],
  isOpen: isRiceLand,
};

type Spot = readonly [x: number, z: number];

/** Other hamlets across the fields: a house facing the paddies, in its bamboo and palms. */
const HAMLETS: readonly (readonly [
  x: number,
  z: number,
  yaw: number,
  model: HouseModelId,
  wall: string,
])[] = [
  [-41, 56, FACING.north, 'ruong', PALETTE.limewash],
  [35, 60, FACING.north, 'lau', PALETTE.wallWhite],
  [122, -210, FACING.south, 'bang', PALETTE.wallMint],
  [204, -208, FACING.south, 'chu-l', PALETTE.sunlitCream],
  [150, 55, FACING.north, 'la', PALETTE.earthWall],
  [...SALT_HAMLET, FACING.north, 'gian', PALETTE.wallWhite],
  [-30, -282, FACING.south, 'la', PALETTE.earthWall],
  [72, -222, FACING.south, 'gian', PALETTE.wallBlue],
  [80, 55, FACING.north, 'chu-l', PALETTE.wallMint],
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
  for (const [x, z, yaw, model, wall] of HAMLETS) {
    world.within({ x, z, yaw }, () => {
      addCountryHouse(world, { model, width: 8.5, wall, solid: false });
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
