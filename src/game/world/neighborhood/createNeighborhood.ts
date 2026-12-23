import { Box3, Group, Vector3 } from 'three';
import type { LoadedAssets } from '../../assets/assetTypes';
import type { BOOT_ASSETS } from '../../assets/manifest';
import { CollisionWorld } from '../../physics/CollisionWorld';
import type { Solid } from '../../physics/Solid';
import { MIRE_DEPTH } from '../../physics/Terrain';
import { QUALITY_PRESETS } from '../../../data/settings';
import { createRandom } from '../../../utils/createRandom';
import type { Area } from '../Area';
import { createFollowingDaylight } from '../createDaylight';
import { createGround, surfaceOf } from '../createGround';
import { createPaddies } from '../createPaddies';
import { createVegetation } from '../createVegetation';
import {
  buildBridge,
  buildCountryEdge,
  buildFarms,
  buildFieldLife,
  buildKiln,
  buildMound,
  buildPasture,
  buildWaysideTrees,
  WAYSIDE_PARTS,
} from '../countryside/buildCountryside';
import { buildSchool, buildVillageHall } from '../countryside/buildCivic';
import { buildEastWays, buildLake, buildPagoda, buildTeaHill } from '../countryside/buildEast';
import { createTea } from '../countryside/createTea';
import { COUNTRY_LANDSCAPE } from '../countryside/fields';
import { buildIslet } from '../countryside/buildIslet';
import { Sky } from '../Sky';
import { createLandscape } from '../terrain/createLandscape';
import { createSurfaceMaterials, type SurfaceMaterials } from '../surfaces';
import { VILLAGE_GATE_SOLIDS, VillageGate } from '../VillageGate';
import { createCountryDogs } from '../countryside/countryDogs';
import { addBoat } from '../kit/riverside';
import { WorldBuilder } from '../WorldBuilder';
import { buildBackdrop, NEIGHBORHOOD_PADDIES } from './buildBackdrop';
import { buildMarket } from './buildMarket';
import { buildBambooRing, buildFront, buildRoad } from './buildPerimeter';
import { buildPondBlock } from './buildPondBlock';
import { buildRiverside } from './buildRiverside';
import { buildSouthBlocks } from './buildSouthBlocks';
import { buildUtilities } from './buildUtilities';
import { buildVillageYard } from './buildVillageYard';
import { isPaved, NEIGHBORHOOD_GROUND, NEIGHBORHOOD_LIT } from './ground';
import { NEIGHBORHOOD_BOUNDS, NEIGHBORHOOD_SPAWN } from './layout';
import { NEIGHBORHOOD_ANIMALS } from './neighborhoodAnimals';
import { createNeighborhoodNavigation, NEIGHBORHOOD_DOGS } from './neighborhoodDogs';
import { NEIGHBORHOOD_FINDS } from './neighborhoodFinds';
import { NEIGHBORHOOD_PASTIMES } from './neighborhoodPastimes';
import {
  NEIGHBORHOOD_BICYCLE,
  NEIGHBORHOOD_ENCOUNTERS,
  NEIGHBORHOOD_NOTICES,
  NEIGHBORHOOD_TITLE,
} from './neighborhoodPlay';
import { NEIGHBORHOOD_STORY, villagerSolids } from './neighborhoodStory';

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

/** Tufts of grass are too small to be made out beyond this share of the view. */
const GRASS_REACH = 0.5;

/**
 * The world is built in a few districts. Each becomes one mesh per surface, so that what lies
 * behind the camera, or far off in the haze, is not drawn.
 */
const DISTRICTS: readonly District[] = [
  { name: 'bamboo-ring', build: buildBambooRing, castShadow: false },
  {
    name: 'road-west',
    build(world) {
      buildRoad(world, 'west');
    },
    castShadow: true,
  },
  {
    name: 'road-east',
    build(world) {
      buildRoad(world, 'east');
    },
    castShadow: true,
  },
  { name: 'market', build: buildMarket, castShadow: true },
  { name: 'riverside', build: buildRiverside, castShadow: true },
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
  { name: 'country-edge', build: buildCountryEdge, castShadow: false },
  { name: 'country-life', build: buildFieldLife, castShadow: true },
  ...WAYSIDE_PARTS.map((part) => ({
    name: `wayside-${part}`,
    build(world: WorldBuilder) {
      buildWaysideTrees(world, part);
    },
    castShadow: true,
  })),
  { name: 'village-hall', build: buildVillageHall, castShadow: true },
  { name: 'school', build: buildSchool, castShadow: true },
  { name: 'mound', build: buildMound, castShadow: true },
  { name: 'kiln', build: buildKiln, castShadow: true },
  { name: 'bridge', build: buildBridge, castShadow: true },
  { name: 'pasture', build: buildPasture, castShadow: true },
  { name: 'farms', build: buildFarms, castShadow: true },
  { name: 'east-ways', build: buildEastWays, castShadow: true },
  { name: 'tea-hill', build: buildTeaHill, castShadow: true },
  { name: 'lake', build: buildLake, castShadow: true },
  { name: 'pagoda', build: buildPagoda, castShadow: true },
  { name: 'islet', build: buildIslet, castShadow: true },
];

/** Everything solid in the hamlet, and what it looks like. */
export function buildNeighborhood(materials: SurfaceMaterials): {
  readonly object: Group;
  readonly solids: readonly Solid[];
} {
  const object = new Group();
  object.name = 'neighborhood';
  const solids: Solid[] = [...VILLAGE_GATE_SOLIDS, ...villagerSolids(NEIGHBORHOOD_STORY)];
  for (const { name, build, castShadow } of DISTRICTS) {
    const world = new WorldBuilder();
    build(world);
    object.add(world.build(name, materials, { castShadow }));
    solids.push(...world.solids);
  }
  return { object, solids };
}

/** The ferry: a broad boat, for people and a bicycle. */
const FERRY_BOAT = { length: 6.6, beam: 0.95 } as const;

function buildFerry(materials: SurfaceMaterials): Group {
  const world = new WorldBuilder();
  addBoat(world, FERRY_BOAT);
  return world.build('ferry-boat', materials);
}

/** Xóm Quẹo: the hamlet among the paddies that the game plays in, ready for a scene. */
export function createNeighborhood(assets: LoadedAssets<typeof BOOT_ASSETS>): Area {
  const random = createRandom(WORLD_SEED);
  const materials = createSurfaceMaterials(assets);
  const built = buildNeighborhood(materials);
  const gate = new VillageGate(materials);
  const world = new CollisionWorld(built.solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
  const sky = new Sky(random);
  const daylight = createFollowingDaylight(NEIGHBORHOOD_LIT);
  const focus = new Vector3();
  /** Beyond this distance the haze has swallowed a district, and it is not drawn at all. */
  let viewDistance = QUALITY_PRESETS.high.viewDistance;
  const isBare = (x: number, z: number): boolean => {
    if (isPaved(x, z) || COUNTRY_LANDSCAPE.isOnWay(x, z)) return false;
    const land = COUNTRY_LANDSCAPE.heightAt(x, z);
    return land > MIRE_DEPTH && world.groundHeight(x, z, TUFT_RADIUS, Infinity) === land;
  };

  // In this order, for they share the dice.
  const ground = createGround(assets.paving, random, materials, NEIGHBORHOOD_GROUND.plan);
  const paddies = createPaddies(random, NEIGHBORHOOD_PADDIES);
  const vegetation = createVegetation(random, NEIGHBORHOOD_GROUND.beds, isBare, (x, z) =>
    COUNTRY_LANDSCAPE.heightAt(x, z),
  );
  const landscape = createLandscape(COUNTRY_LANDSCAPE, random);
  const tea = createTea(COUNTRY_LANDSCAPE, random);
  /** What is left out of the picture when it is too far off to be seen. */
  const districts = [built.object, landscape, tea, paddies].flatMap(({ children }) =>
    children.map((district) => ({ district, bounds: new Box3().setFromObject(district) })),
  );
  const surfaceOnPlan = surfaceOf(NEIGHBORHOOD_GROUND.plan);

  const object = new Group();
  object.name = 'neighborhood-area';
  object.add(
    sky.object,
    ground,
    paddies,
    landscape,
    tea,
    vegetation.object,
    daylight.object,
    buildBackdrop(materials),
    gate.object,
    built.object,
  );
  return {
    object,
    world,
    spawn: NEIGHBORHOOD_SPAWN,
    navigation: createNeighborhoodNavigation(world),
    dogs: [...NEIGHBORHOOD_DOGS, ...createCountryDogs(world)],
    animals: NEIGHBORHOOD_ANIMALS,
    pastimes: { ...NEIGHBORHOOD_PASTIMES, boat: buildFerry(materials) },
    encounters: NEIGHBORHOOD_ENCOUNTERS,
    notices: NEIGHBORHOOD_NOTICES,
    finds: NEIGHBORHOOD_FINDS,
    bicycle: NEIGHBORHOOD_BICYCLE,
    story: NEIGHBORHOOD_STORY,
    title: NEIGHBORHOOD_TITLE,
    surfaceAt(x, z) {
      if (COUNTRY_LANDSCAPE.isMire(x, z)) return 'water';
      return COUNTRY_LANDSCAPE.isOnWay(x, z) ? 'earth' : surfaceOnPlan(x, z);
    },
    setQuality(quality) {
      daylight.setShadowMapSize(quality.shadowMapSize);
      vegetation.setDensity(quality.grass);
      viewDistance = quality.viewDistance;
    },
    setDusk(dusk) {
      daylight.setDusk(dusk);
      sky.setDusk(dusk);
    },
    pose(time, around) {
      gate.pose(time);
      sky.pose(time, around);
      daylight.follow(around.x, around.z);
      focus.set(around.x, around.y, around.z);
      for (const { district, bounds } of districts) {
        district.visible = bounds.distanceToPoint(focus) < viewDistance;
      }
      vegetation.cull(around.x, around.z, viewDistance * GRASS_REACH);
    },
  };
}
