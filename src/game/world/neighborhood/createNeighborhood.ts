import { Group } from 'three';
import type { LoadedAssets } from '../../assets/assetTypes';
import type { BOOT_ASSETS } from '../../assets/manifest';
import { CollisionWorld } from '../../physics/CollisionWorld';
import type { Solid } from '../../physics/Solid';
import { createRandom } from '../../../utils/createRandom';
import type { Area } from '../Area';
import { createDaylight } from '../createDaylight';
import { createGround } from '../createGround';
import { createPaddies } from '../createPaddies';
import { createVegetation } from '../createVegetation';
import { Sky } from '../Sky';
import { createSurfaceMaterials, type SurfaceMaterials } from '../surfaces';
import { VILLAGE_GATE_SOLIDS, VillageGate } from '../VillageGate';
import { WorldBuilder } from '../WorldBuilder';
import { buildBackdrop, NEIGHBORHOOD_PADDIES } from './buildBackdrop';
import { buildBambooRing, buildFront } from './buildPerimeter';
import { buildPondBlock } from './buildPondBlock';
import { buildSouthBlocks } from './buildSouthBlocks';
import { buildUtilities } from './buildUtilities';
import { buildVillageYard } from './buildVillageYard';
import { isPaved, NEIGHBORHOOD_GROUND, NEIGHBORHOOD_LIT } from './ground';
import { NEIGHBORHOOD_BOUNDS, NEIGHBORHOOD_SPAWN } from './layout';
import { createNeighborhoodNavigation, NEIGHBORHOOD_DOGS } from './neighborhoodDogs';
import { NEIGHBORHOOD_FINDS } from './neighborhoodFinds';
import { NEIGHBORHOOD_ENCOUNTERS, NEIGHBORHOOD_NOTICES } from './neighborhoodPlay';

/** Fixes the scattering of grass, flowers, paddies and clouds, so every visit looks the same. */
const WORLD_SEED = 20261222;
/** A tuft needs this much room around it. */
const TUFT_RADIUS = 0.12;

interface District {
  readonly name: string;
  readonly build: (world: WorldBuilder) => void;
  /** Whether what stands here throws a shadow where somebody can see it. */
  readonly castShadow: boolean;
}

/**
 * The hamlet is built in a few districts. Each becomes one mesh per surface, so that what lies
 * behind the camera is not drawn.
 */
const DISTRICTS: readonly District[] = [
  { name: 'bamboo-ring', build: buildBambooRing, castShadow: false },
  {
    name: 'front',
    build(world) {
      buildFront(world);
      buildUtilities(world);
    },
    castShadow: true,
  },
  { name: 'south-blocks', build: buildSouthBlocks, castShadow: true },
  { name: 'village-yard', build: buildVillageYard, castShadow: true },
  { name: 'pond-block', build: buildPondBlock, castShadow: true },
];

/** Everything solid in the hamlet, and what it looks like. */
export function buildNeighborhood(materials: SurfaceMaterials): {
  readonly object: Group;
  readonly solids: readonly Solid[];
} {
  const object = new Group();
  object.name = 'neighborhood';
  const solids: Solid[] = [...VILLAGE_GATE_SOLIDS];
  for (const { name, build, castShadow } of DISTRICTS) {
    const world = new WorldBuilder();
    build(world);
    object.add(world.build(name, materials, { castShadow }));
    solids.push(...world.solids);
  }
  return { object, solids };
}

/** Xóm Nhỏ: the hamlet among the paddies that the game plays in, ready for a scene. */
export function createNeighborhood(assets: LoadedAssets<typeof BOOT_ASSETS>): Area {
  const random = createRandom(WORLD_SEED);
  const materials = createSurfaceMaterials(assets);
  const built = buildNeighborhood(materials);
  const gate = new VillageGate(materials);
  const world = new CollisionWorld(built.solids, NEIGHBORHOOD_BOUNDS);
  const sky = new Sky(random);
  const isBare = (x: number, z: number): boolean =>
    !isPaved(x, z) && world.groundHeight(x, z, TUFT_RADIUS, Infinity) === 0;

  const object = new Group();
  object.name = 'neighborhood-area';
  object.add(
    sky.object,
    createGround(assets.paving, random, materials, NEIGHBORHOOD_GROUND.plan),
    createPaddies(random, NEIGHBORHOOD_PADDIES),
    createVegetation(random, NEIGHBORHOOD_GROUND.beds, isBare),
    createDaylight(NEIGHBORHOOD_LIT),
    buildBackdrop(materials),
    gate.object,
    built.object,
  );
  return {
    object,
    world,
    spawn: NEIGHBORHOOD_SPAWN,
    navigation: createNeighborhoodNavigation(world),
    dogs: NEIGHBORHOOD_DOGS,
    encounters: NEIGHBORHOOD_ENCOUNTERS,
    notices: NEIGHBORHOOD_NOTICES,
    finds: NEIGHBORHOOD_FINDS,
    pose(time) {
      gate.pose(time);
      sky.pose(time);
    },
  };
}
