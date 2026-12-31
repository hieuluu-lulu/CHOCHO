import { Group, Vector3 } from 'three';
import type { LoadedAssets } from '../../assets/assetTypes';
import type { BOOT_ASSETS } from '../../assets/manifest';
import { Ditches } from '../../ditch/Ditches';
import { CollisionWorld } from '../../physics/CollisionWorld';
import type { BicycleStand } from '../../entities/Bicycle/BicycleStand';
import type { Solid } from '../../physics/Solid';
import { MIRE_DEPTH } from '../../physics/Terrain';
import { QUALITY_PRESETS } from '../../../data/settings';
import { createRandom } from '../../../utils/createRandom';
import { atOnce, between, Works, type Steps } from '../../../utils/Works';
import type { Area } from '../Area';
import { createFollowingDaylight } from '../createDaylight';
import { createGround, surfaceOf } from '../createGround';
import { createPaddies } from '../createPaddies';
import { createVegetation } from '../createVegetation';
import { Lawn } from '../ground/Lawn';
import { RiceStand } from '../paddy/RiceStand';
import { createRiceUniforms } from '../paddy/riceShader';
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
import { buildGardenBeds, buildGardenFrames } from '../countryside/buildGarden';
import { createBeach } from '../countryside/createBeach';
import { buildDogYard } from '../countryside/buildDogYard';
import { createGardenEarth } from '../countryside/createGardenEarth';
import {
  buildFarSalt,
  buildMelons,
  buildSalt,
  buildWindbreak,
  SALT_MILLS,
} from '../countryside/buildCoastFields';
import {
  EAST_SALT,
  FAR_SALT,
  isWorkedCoast,
  panUnder,
  SHRIMP_PONDS,
  WEST_SALT,
} from '../countryside/coastFields';
import { COUNTRY_EDGE } from '../countryside/layout';
import { buildWaterworks } from '../countryside/buildWaterworks';
import { buildEastWays, buildLake, buildTeaHill } from '../countryside/buildEast';
import {
  buildEgretPond,
  buildGroveWays,
  buildGroveWood,
  buildWeavers,
  GROVE_PARTS,
} from '../countryside/buildGrove';
import { buildPagodaGarden, buildPagodaHall } from '../countryside/buildPagoda';
import {
  buildBathingBeach,
  buildFarNorthBeach,
  buildFarSouthBeach,
  buildJettyBeach,
} from '../countryside/buildBeach';
import { buildSeaHeads, buildSeaWood } from '../countryside/buildSea';
import { COAST, isBareCoast, isSandy } from '../countryside/seaLayout';
import { isTroddenBare } from '../countryside/dogYardEarth';
import { PAGODA_LEAVES } from '../countryside/pagodaLayout';
import { createTea } from '../countryside/createTea';
import { TeaRows } from '../countryside/teaRows';
import { TeaLeaves } from '../countryside/TeaLeaves';
import { TeaShoots } from '../countryside/TeaShoots';
import { COUNTRY_CHANNELS, COUNTRY_LANDSCAPE } from '../countryside/fields';
import { buildFeast } from '../islet/buildFeast';
import { buildNorthHomes, buildSouthHomes } from '../islet/buildHomes';
import { buildShore } from '../islet/buildShore';
import { buildFerrySquare, buildStreet } from '../islet/buildStreet';
import { Sky } from '../Sky';
import { Stretch } from '../Stretch';
import { createBanks } from '../terrain/createBanks';
import { createLandscape } from '../terrain/createLandscape';
import { depthInside } from '../terrain/Landscape';
import { createSurfaceMaterials, type SurfaceMaterials } from '../surfaces';
import { VILLAGE_GATE_SOLIDS, VillageGate } from '../VillageGate';
import { createCountryDogs } from '../countryside/countryDogs';
import { RIVER_CONFIG } from '../../../data/river';
import { ISLET } from '../countryside/isletLayout';
import { RIVER_BERTHS, RIVER_PLACEMENT } from '../countryside/riverBerths';
import { RIVER_TRAFFIC } from '../countryside/riverLayout';
import { addDoorLeaf } from '../kit/doorLeaf';
import { addBoat } from '../kit/riverside';
import { createFleet } from '../kit/riverFleet';
import { createRiver } from '../river/createRiver';
import { createSaltPans } from '../salt/createSaltPans';
import { SaltMills } from '../salt/SaltMills';
import { BeachBall } from '../sea/BeachBall';
import { BeachCrabs } from '../sea/BeachCrabs';
import { createSea } from '../sea/createSea';
import { SeaCraft } from '../sea/SeaCraft';
import { swellAt, wavesBroken } from '../sea/swell';
import { createInlandWater } from '../water/createInlandWater';
import { NightLights } from '../night/NightLights';
import { WorldBuilder, type LightSpot } from '../WorldBuilder';
import { raiseBackyard } from './backyard';
import { buildBackdrop, isRiceLand, NEIGHBORHOOD_PADDIES, RIVER } from './buildBackdrop';
import { buildCommunalYard } from './buildCommunalYard';
import { buildXomBen, buildXomChua, buildXomDuoi } from './buildHamlets';
import { buildMarket } from './buildMarket';
import { raiseFair } from './buildFair';
import { buildFairGround } from './buildFairGround';
import { buildMarketSouth } from './buildMarketSouth';
import { buildSouthEast, buildSouthWest } from './buildSouth';
import { buildFriendsLane, LANE_PARTS } from './buildFriendsLane';
import { buildBambooRing, buildFront, buildRoad } from './buildPerimeter';
import { buildPondBlock } from './buildPondBlock';
import { buildRiverside, FIELD } from './buildRiverside';
import { buildSouthBlocks } from './buildSouthBlocks';
import { raiseTet, TET_PLACES } from './buildTet';
import { buildUtilities } from './buildUtilities';
import { buildVillageYard } from './buildVillageYard';
import { isPaved, NEIGHBORHOOD_GROUND, NEIGHBORHOOD_LIT } from './ground';
import { INLAND_WATERS } from './inlandWaters';
import { area, EAST_LAND, NEIGHBORHOOD_BOUNDS, NEIGHBORHOOD_SPAWN } from './layout';
import type { BuildersOf, HouseBuilders } from './compounds';
import { createHomesteads, lotAt } from './createHomesteads';
import { createOpenHouses, OWN_HOUSE, partsOf } from './createOpenHouses';
import { fitHomes, type HomeFittings } from './friendsRooms';
import { isDug } from './home';
import { NEIGHBORHOOD_ANIMALS } from './neighborhoodAnimals';
import { createHomeRoads, createShelters } from './homeRoads';
import { NEIGHBORHOOD_FOLK } from './neighborhoodFolk';
import { createNeighborhoodNavigation, NEIGHBORHOOD_DOGS } from './neighborhoodDogs';
import { NEIGHBORHOOD_FINDS } from './neighborhoodFinds';
import { NEIGHBORHOOD_PASTIMES } from './neighborhoodPastimes';
import {
  NEIGHBORHOOD_BICYCLE,
  NEIGHBORHOOD_ENCOUNTERS,
  NEIGHBORHOOD_NOTICES,
  NEIGHBORHOOD_TITLE,
} from './neighborhoodPlay';
import { NEIGHBORHOOD_SECRETS } from './neighborhoodSecrets';
import { NEIGHBORHOOD_STORY } from './neighborhoodStory';
import { NEIGHBORHOOD_WATERS } from './neighborhoodWaters';
import { createVillageLife } from './villageLife';
import { TEA_PLACES } from './workPlaces';
import { SCHOOL_PLAN } from '../countryside/schoolPlan';

/** Fixes the scattering of grass, flowers, paddies and clouds, so every visit looks the same. */
const WORLD_SEED = 20261222;
/** A tuft needs this much room around it. */
const TUFT_RADIUS = 0.12;

interface District {
  readonly name: string;
  /** `open` is for the houses that one can go into, which are baked apart from their district. */
  readonly build: (world: WorldBuilder, open: BuildersOf) => void;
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
  { name: 'market-south', build: buildMarketSouth, castShadow: true },
  { name: 'south-west', build: buildSouthWest, castShadow: true },
  { name: 'south-east', build: buildSouthEast, castShadow: true },
  { name: 'communal-yard', build: buildCommunalYard, castShadow: true },
  { name: 'fair-ground', build: buildFairGround, castShadow: true },
  { name: 'xom-ben', build: buildXomBen, castShadow: true },
  { name: 'xom-duoi', build: buildXomDuoi, castShadow: true },
  { name: 'xom-chua', build: buildXomChua, castShadow: true },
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
  ...LANE_PARTS.map((part) => ({
    name: `friends-lane-${part}`,
    build(world: WorldBuilder, open: BuildersOf) {
      buildFriendsLane(world, part, open);
    },
    castShadow: true,
  })),
  { name: 'country-edge', build: buildCountryEdge, castShadow: false },
  { name: 'country-life', build: buildFieldLife, castShadow: true },
  // What grows low hides the ground that its shadow would fall on.
  ...(['west', 'east'] as const).map((side) => ({
    name: `garden-${side}`,
    build(world: WorldBuilder) {
      buildGardenBeds(world, side);
    },
    castShadow: false,
  })),
  { name: 'garden-frames', build: buildGardenFrames, castShadow: true },
  ...WAYSIDE_PARTS.map((part) => ({
    name: `wayside-${part}`,
    build(world: WorldBuilder) {
      buildWaysideTrees(world, part);
    },
    castShadow: true,
  })),
  { name: 'village-hall', build: buildVillageHall, castShadow: true },
  { name: 'school', build: buildSchool, castShadow: true },
  {
    // Two steps from one another among the paddies, and seen together.
    name: 'mound',
    build(world) {
      buildMound(world);
      buildDogYard(world);
    },
    castShadow: true,
  },
  { name: 'kiln', build: buildKiln, castShadow: true },
  { name: 'bridge', build: buildBridge, castShadow: true },
  { name: 'grove-ways', build: buildGroveWays, castShadow: true },
  ...(['west', 'middle', 'east'] as const).map((part) => ({
    name: `waterworks-${part}`,
    build(world: WorldBuilder) {
      buildWaterworks(world, part);
    },
    castShadow: true,
  })),
  { name: 'egret-pond', build: buildEgretPond, castShadow: true },
  { name: 'weavers', build: buildWeavers, castShadow: true },
  ...GROVE_PARTS.map((part) => ({
    name: `grove-${part}`,
    build(world: WorldBuilder) {
      buildGroveWood(world, part);
    },
    castShadow: true,
  })),
  { name: 'pasture', build: buildPasture, castShadow: true },
  { name: 'farms', build: buildFarms, castShadow: true },
  { name: 'east-ways', build: buildEastWays, castShadow: true },
  { name: 'tea-hill', build: buildTeaHill, castShadow: true },
  { name: 'lake', build: buildLake, castShadow: true },
  { name: 'pagoda-hall', build: buildPagodaHall, castShadow: true },
  { name: 'pagoda-garden', build: buildPagodaGarden, castShadow: true },
  { name: 'islet-square', build: buildFerrySquare, castShadow: true },
  ...(['east', 'west'] as const).map((part) => ({
    name: `islet-street-${part}`,
    build(world: WorldBuilder) {
      buildStreet(world, part);
    },
    castShadow: true,
  })),
  { name: 'islet-feast', build: buildFeast, castShadow: true },
  { name: 'islet-north', build: buildNorthHomes, castShadow: true },
  { name: 'islet-south', build: buildSouthHomes, castShadow: true },
  { name: 'islet-shore', build: buildShore, castShadow: true },
  { name: 'salt', build: buildSalt, castShadow: true },
  { name: 'salt-far', build: buildFarSalt, castShadow: false },
  { name: 'melons', build: buildMelons, castShadow: true },
  { name: 'windbreak', build: buildWindbreak, castShadow: true },
  { name: 'beach-far-north', build: buildFarNorthBeach, castShadow: true },
  { name: 'beach-north', build: buildBathingBeach, castShadow: true },
  { name: 'beach-south', build: buildJettyBeach, castShadow: true },
  { name: 'beach-far-south', build: buildFarSouthBeach, castShadow: true },
  { name: 'sea-heads', build: buildSeaHeads, castShadow: false },
  // Out of reach beyond the rocks, and seen against the light.
  ...(['north', 'south'] as const).map((part) => ({
    name: `sea-wood-${part}`,
    build(world: WorldBuilder) {
      buildSeaWood(world, part);
    },
    castShadow: false,
  })),
];

/** Everything solid in the hamlet, and what it looks like. */
export interface BuiltNeighborhood {
  readonly object: Group;
  /** The districts, each of which is only shown where it can be seen. */
  readonly stretches: readonly Stretch[];
  readonly solids: readonly Solid[];
  /** Those of the people of the story, who do not always stand in the same place. */
  readonly bodies: VillagerBodies;
  /** What is lit once it is dark. */
  readonly lights: readonly LightSpot[];
  /** The bicycles that can be borrowed, whose bodies are among the solids. */
  readonly stands: readonly BicycleStand[];
  /** Those of the houses along the lane of the friends, which are dark until somebody lives there. */
  readonly lamps: readonly LightSpot[];
  /** The houses that one can go into by whose they are; their solids are among the others. */
  readonly open: ReadonlyMap<string, HouseBuilders>;
  /** What opens and shuts of the homes of the player and their friends. */
  readonly homes: readonly HomeFittings[];
  /** The yard behind each of these, put up once for all of them. */
  readonly yard: WorldBuilder;
}

export function buildNeighborhood(materials: SurfaceMaterials): BuiltNeighborhood {
  return atOnce(raiseDistricts(materials, new Works(false)));
}

/** Where the game opens, and how far one sees from there at the most. */
const OPENING = new Vector3(NEIGHBORHOOD_SPAWN.x, NEIGHBORHOOD_SPAWN.y, NEIGHBORHOOD_SPAWN.z);
const SIGHT = QUALITY_PRESETS.high.viewDistance;

/** District by district. What lies out of sight of the opening is planned among `works`. */
function* raiseDistricts(materials: SurfaceMaterials, works: Works): Steps<BuiltNeighborhood> {
  const object = new Group();
  object.name = 'neighborhood';
  const { villagers, gathering = [] } = NEIGHBORHOOD_STORY;
  const bodies = new VillagerBodies(villagers, gathering);
  const solids: Solid[] = [...VILLAGE_GATE_SOLIDS, ...bodies.solids];
  const lights: LightSpot[] = [];
  const stands: BicycleStand[] = [];
  const lamps: LightSpot[] = [];
  const open = new Map<string, HouseBuilders>();
  const stretches: Stretch[] = [];
  const outlook = { works, opening: OPENING, sight: SIGHT };
  for (const { name, build, castShadow } of DISTRICTS) {
    const world = new WorldBuilder();
    build(world, (id) => {
      // From outside the houses of the friends are a part of the block that they stand in.
      const shell = id === OWN_HOUSE ? new WorldBuilder() : world;
      const parts = open.get(id) ?? { shell, room: new WorldBuilder() };
      open.set(id, parts);
      return parts;
    });
    const stretch = world.raise(name, materials, { castShadow, ...outlook });
    stretches.push(stretch);
    object.add(stretch.object);
    solids.push(...world.solids);
    for (const light of world.lights) (lotAt(light.x, light.z) > 0 ? lamps : lights).push(light);
    stands.push(...world.stands);
    yield stretches.length / DISTRICTS.length;
  }
  for (const [id, { shell, room }] of open) {
    if (id === OWN_HOUSE) solids.push(...shell.solids);
    solids.push(...room.solids);
  }
  const yard = raiseBackyard();
  const homes = fitHomes(yard);
  for (const { solids: inside, locks, mother } of homes) {
    solids.push(...inside, ...locks.map(({ solid }) => solid));
    if (mother) solids.push(mother.solid);
  }
  return { object, stretches, solids, bodies, lights, lamps, stands, open, homes, yard };
}

/** The ferry: a broad boat, for people and a bicycle. */
const FERRY_BOAT = { length: 6.6, beam: 0.95 } as const;

function buildFerry(materials: SurfaceMaterials): Group {
  const world = new WorldBuilder();
  addBoat(world, FERRY_BOAT);
  return world.build('ferry-boat', materials);
}

function buildDoorLeaf(materials: SurfaceMaterials, side: 1 | -1): Group {
  const world = new WorldBuilder();
  world.place({}, (prop) => {
    addDoorLeaf(prop, side);
  });
  return world.build('door-leaf', materials);
}

/** No blades on the football field, whose lines have to be seen, nor on sand. */
const SHORE = COUNTRY_LANDSCAPE.plan.rises.find(({ edge }) => edge !== undefined);
function isMown(x: number, z: number): boolean {
  if (
    Math.abs(x - FIELD.x) < FIELD.halfWidth + 0.6 &&
    z > FIELD.north - 0.6 &&
    z < FIELD.south + 0.6
  )
    return true;
  if (isBareCoast(x, z) || isWorkedCoast(x, z)) return true;
  if (!SHORE) return false;
  const inside = depthInside(SHORE, x, z);
  return inside > 0 && inside < SHORE.run - 0.4;
}

/** Where water hyacinth drifts down the river: clear of the landings on both sides. */
const DRIFT = area(-154, -173, -96, 74);

/** Nothing grows on the open river, for all that its bed lies as high as the land. */
function isRiver(x: number, z: number): boolean {
  return x < RIVER.maxX && (!SHORE || depthInside(SHORE, x, z) <= 0);
}

/** From further away than this no shadow reaches the ground that is lit around the player. */
const SHADED = NEIGHBORHOOD_LIT.radius + 6;
/** In a storm whatever the wind moves goes so much faster, and so do the canals. */
const STORM_HASTE = 1.3;
/** Under dark clouds about half of the lamps are lit, as on an evening that has come so far. */
const LAMPS_IN_A_STORM = 0.86;
/** Tea leaves this much room round whatever is built or grown on its hills. */
const TEA_ROOM = 0.75;
/** The bushes have leaves of their own so many times as far as there is grass on the ground. */
const TEA_REACH = 2.1;

/** Xóm Quẹo: the hamlet among the paddies that the game plays in, ready for a scene. */
export function createNeighborhood(assets: LoadedAssets<typeof BOOT_ASSETS>): Area {
  return atOnce(raiseNeighborhood(assets, new Works(false)));
}

/**
 * The same step by step, so that something can move on the screen meanwhile. What is out of sight
 * where the game opens is planned among `works`.
 */
export function* raiseNeighborhood(
  assets: LoadedAssets<typeof BOOT_ASSETS>,
  works: Works,
): Steps<Area> {
  const random = createRandom(WORLD_SEED);
  const wind = createRiceUniforms();
  const materials = createSurfaceMaterials(assets, wind);
  const built = yield* between(0, 0.6, raiseDistricts(materials, works));
  const gate = new VillageGate(materials);
  const world = new CollisionWorld(built.solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
  const sky = new Sky(random);
  const daylight = createFollowingDaylight(NEIGHBORHOOD_LIT);
  const focus = new Vector3();
  /** Beyond this distance the haze has swallowed a district, and it is not drawn at all. */
  let viewDistance = QUALITY_PRESETS.high.viewDistance;
  const isBare = (x: number, z: number): boolean => {
    if (isRiver(x, z) || isPaved(x, z) || COUNTRY_LANDSCAPE.isOnWay(x, z)) return false;
    if (isWorkedCoast(x, z) || isDug(x, z) || isTroddenBare(x, z)) return false;
    const land = COUNTRY_LANDSCAPE.heightAt(x, z);
    return land > MIRE_DEPTH && world.groundHeight(x, z, TUFT_RADIUS, Infinity) === land;
  };

  yield 0.62;

  // In this order, for they share the dice.
  const ground = createGround(assets.paving, materials, NEIGHBORHOOD_GROUND.plan);
  yield 0.67;
  const paddies = createPaddies(NEIGHBORHOOD_PADDIES, wind);
  yield 0.7;
  const rice = new RiceStand(
    NEIGHBORHOOD_PADDIES.fields.flatMap(({ plots }) => plots),
    isRiceLand,
    wind,
  );
  const lawnReach = { value: QUALITY_PRESETS.high.lawn };
  const tea = new TeaRows(COUNTRY_LANDSCAPE, (x, z) => {
    const land = COUNTRY_LANDSCAPE.heightAt(x, z);
    return world.groundHeight(x, z, TEA_ROOM, Infinity) === land;
  });
  yield 0.74;
  const lawn = new Lawn(wind, lawnReach, (x, z) =>
    isMown(x, z) || tea.covers(x, z) || !isBare(x, z) ? null : COUNTRY_LANDSCAPE.heightAt(x, z),
  );
  const shoots = new TeaShoots(wind, lawnReach, (x, z) => tea.hedgeAt(x, z));
  const teaReach = { value: QUALITY_PRESETS.high.lawn * TEA_REACH };
  const teaLeaves = new TeaLeaves(assets.foliage, wind, teaReach, tea.bushes);
  const vegetation = createVegetation(
    random,
    NEIGHBORHOOD_GROUND.beds,
    isBare,
    (x, z) => COUNTRY_LANDSCAPE.heightAt(x, z),
    wind,
  );
  yield 0.81;
  const river = createRiver(
    { bounds: RIVER, island: ISLET, current: RIVER_CONFIG.current },
    wind.uTime,
  );
  const waters = createInlandWater(INLAND_WATERS, wind.uTime);
  const banks = createBanks(COUNTRY_LANDSCAPE, COUNTRY_CHANNELS);
  yield 0.83;
  const landscape = createLandscape(COUNTRY_LANDSCAPE, (x, z) => tea.covers(x, z));
  yield 0.88;
  const hedges = createTea(tea, wind, teaReach);
  yield 0.9;
  const garden = createGardenEarth();
  const beach = createBeach();
  // Whoever swims in it goes by the clock of the scene, which no storm drives on.
  const swell = { value: 0 };
  const sea = createSea(COAST, EAST_LAND, swell);
  const craft = new SeaCraft(COAST, materials);
  const crabs = new BeachCrabs(COAST);
  const ball = new BeachBall(COAST);
  const salt = createSaltPans(
    [
      { name: 'west', pans: WEST_SALT, bends: 6 },
      { name: 'east', pans: EAST_SALT, bends: 6 },
      { name: 'far', pans: FAR_SALT, bends: 2 },
      { name: 'ponds', pans: SHRIMP_PONDS(COUNTRY_EDGE.minZ - 0.5), bends: 2 },
    ],
    wind.uTime,
  );
  const mills = new SaltMills(SALT_MILLS, materials);
  /** What is left out of the picture when it is too far off to be seen. */
  const districts = [
    landscape,
    banks,
    hedges,
    garden,
    beach,
    paddies,
    waters.object,
    salt.object,
    mills.object,
    { children: [river.object, sea.object, craft.object] },
  ].flatMap(({ children }) => children.map((child) => new Stretch(child)));
  const stretches = [...built.stretches, ...districts];
  yield 0.92;
  // Rooms have materials of their own, since lamps light them at night: that of the player's home
  // burns on when everybody else has put out theirs.
  const indoors = (): SurfaceMaterials => createSurfaceMaterials(assets, wind);
  const { neighbours, lamps } = createOpenHouses(built.open, indoors());
  const homesteads = createHomesteads({
    own: partsOf(built.open, OWN_HOUSE),
    fittings: built.homes,
    yard: built.yard,
    lamps: built.lamps,
    bodies: built.bodies,
    materials,
    indoors,
  });
  const lights = new NightLights([...built.lights, ...lamps]);
  yield 0.94;
  const surfaceOnPlan = surfaceOf(NEIGHBORHOOD_GROUND.plan);

  const object = new Group();
  object.name = 'neighborhood-area';
  object.add(
    sky.object,
    ground,
    paddies,
    waters.object,
    river.object,
    beach,
    sea.object,
    craft.object,
    crabs.object,
    ball.object,
    salt.object,
    mills.object,
    rice.object,
    lawn.object,
    shoots.object,
    teaLeaves.object,
    landscape,
    banks,
    hedges,
    garden,
    vegetation.object,
    daylight.object,
    buildBackdrop(materials),
    gate.object,
    built.object,
    ...homesteads.map((homestead) => homestead.object),
    ...neighbours.map(({ object: friends }) => friends),
    lights.object,
  );
  yield 0.96;
  const navigation = createNeighborhoodNavigation(world);
  const roads = createHomeRoads(world, navigation.graph);
  const under = { dusk: 0, gloom: 0 };
  /** Water has the sky in it, and lamps are lit whenever it gets dark, be it for a storm. */
  const dim = (): void => {
    const { dusk, gloom } = under;
    for (const water of [river, sea, waters, salt]) water.setDusk(dusk, gloom);
    const lit = Math.max(dusk, gloom * LAMPS_IN_A_STORM);
    lights.setDusk(lit);
    for (const homestead of homesteads) homestead.light(lit);
  };
  return {
    object,
    works,
    world,
    spawn: NEIGHBORHOOD_SPAWN,
    navigation,
    dogs: [...NEIGHBORHOOD_DOGS, ...createCountryDogs(world)],
    animals: NEIGHBORHOOD_ANIMALS,
    folk: NEIGHBORHOOD_FOLK,
    homeward: {
      roads,
      shelters: createShelters(world, roads),
      door: { left: buildDoorLeaf(materials, 1), right: buildDoorLeaf(materials, -1) },
    },
    waters: NEIGHBORHOOD_WATERS,
    pastimes: {
      ...NEIGHBORHOOD_PASTIMES,
      boat: buildFerry(materials),
      tea: { ...TEA_PLACES, hedgeAt: (x, z) => tea.hedgeAt(x, z)?.y ?? null },
    },
    river: {
      placement: RIVER_PLACEMENT,
      berths: RIVER_BERTHS,
      fleet: createFleet(RIVER_TRAFFIC.boats, materials),
      drift: DRIFT,
    },
    school: SCHOOL_PLAN,
    tet: {
      places: TET_PLACES,
      raise: (year) => raiseTet(year, materials),
    },
    fair: { raise: () => raiseFair(materials) },
    life: createVillageLife((x, z) => tea.hedgeAt(x, z) !== null),
    leaves: PAGODA_LEAVES,
    encounters: NEIGHBORHOOD_ENCOUNTERS,
    notices: NEIGHBORHOOD_NOTICES,
    finds: NEIGHBORHOOD_FINDS,
    bicycle: NEIGHBORHOOD_BICYCLE,
    stands: built.stands,
    story: { ...NEIGHBORHOOD_STORY, bodies: built.bodies },
    secrets: NEIGHBORHOOD_SECRETS,
    homesteads,
    neighbours,
    glowAt: (x, z) => {
      if (isRiver(x, z) || isPaved(x, z) || isBareCoast(x, z) || isWorkedCoast(x, z)) return null;
      return Math.max(COUNTRY_LANDSCAPE.heightAt(x, z), 0);
    },
    title: NEIGHBORHOOD_TITLE,
    surfaceAt(x, z) {
      if (COUNTRY_LANDSCAPE.isMire(x, z)) return 'water';
      const pan = panUnder(x, z);
      // Salt crunches underfoot; where it has not come out yet one splashes.
      if (pan) return pan.stage === 'ripe' ? 'sand' : 'water';
      if (isSandy(x, z)) return 'sand';
      return COUNTRY_LANDSCAPE.isOnWay(x, z) ? 'earth' : surfaceOnPlan(x, z);
    },
    surf: {
      shoreAt: (z) => COAST.shoreAt(z),
      heightAt: (x, z, time) => COAST.plan.level + swellAt(-COAST.inland(x, z), z, time),
      wavesBroken,
    },
    ditches: new Ditches(world, COUNTRY_CHANNELS),
    setQuality(quality) {
      daylight.setShadowMapSize(quality.shadowMapSize);
      vegetation.setDensity(quality.grass);
      viewDistance = quality.viewDistance;
      wind.uNear.value = quality.rice;
      lawnReach.value = quality.lawn;
      teaReach.value = quality.lawn * TEA_REACH;
    },
    setDusk(dusk) {
      daylight.setDusk(dusk);
      sky.setDusk(dusk);
      for (const each of [...homesteads, ...neighbours]) each.setDusk(dusk);
      under.dusk = dusk;
      dim();
    },
    setWeather(weather) {
      daylight.setWeather(weather);
      sky.setWeather(weather);
      if (weather.gloom === under.gloom) return;
      under.gloom = wind.uGale.value = weather.gloom;
      dim();
    },
    setSlumber(share) {
      lights.putOut(share);
      for (const each of homesteads) each.setSlumber(share);
      for (const each of neighbours) each.setSlumber(share);
    },
    pose(time, around) {
      gate.pose(time, Math.hypot(around.x, around.z));
      sky.pose(time, around);
      daylight.follow(around.x, around.z);
      focus.set(around.x, around.y, around.z);
      for (const each of homesteads) each.pose(around.x, around.z, viewDistance);
      for (const each of neighbours) each.pose(around.x, around.z, viewDistance);
      // Their shadows fall outside what the sun's map covers long before they are out of sight.
      for (const stretch of stretches) stretch.show(focus, viewDistance, SHADED);
      vegetation.cull(around.x, around.z, viewDistance * GRASS_REACH);
      wind.uTime.value += Math.max(time - swell.value, 0) * (1 + wind.uGale.value * STORM_HASTE);
      swell.value = time;
      if (craft.object.visible) craft.pose(time);
      crabs.pose(time, around);
      ball.object.visible = Math.abs(around.z - ball.object.position.z) < viewDistance;
      if (ball.object.visible) ball.pose(time);
      mills.pose(time);
      rice.tend(around.x, around.z);
      if (lawnReach.value === 0) return;
      lawn.tend(around.x, around.z);
      shoots.tend(around.x, around.z);
      teaLeaves.tend(around.x, around.z);
    },
    cull(camera) {
      rice.cull(camera);
      for (const grown of [lawn, shoots, teaLeaves]) {
        if (lawnReach.value > 0) grown.cull(camera);
        else grown.object.visible = false;
      }
    },
  };
}
import { VillagerBodies } from '../../entities/Villager/VillagerBodies';
