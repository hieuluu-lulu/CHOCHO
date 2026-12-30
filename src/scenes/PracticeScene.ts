import { Group } from 'three';
import type { LoadedAssets } from '../game/assets/assetTypes';
import type { BOOT_ASSETS } from '../game/assets/manifest';
import { CollisionWorld } from '../game/physics/CollisionWorld';
import { NO_ENCOUNTER_RULES } from '../game/systems/EncounterSystem';
import { NO_FINDS } from '../game/systems/ExplorationSystem';
import { NO_STORY } from '../game/systems/StorySystem';
import { NO_PASTIMES, type Area } from '../game/world/Area';
import { NO_LIFE } from '../game/world/AreaLife';
import {
  buildPracticeYard,
  PRACTICE_YARD_BOUNDS,
  PRACTICE_YARD_SPAWN,
} from '../game/world/buildPracticeYard';
import { buildSurroundings } from '../game/world/buildSurroundings';
import { createDaylight } from '../game/world/createDaylight';
import { createGround, surfaceOf } from '../game/world/createGround';
import { createBreeze } from '../game/world/foliage/sheetMaterial';
import { createVegetation } from '../game/world/createVegetation';
import { PRACTICE_YARD_GROUND, PRACTICE_YARD_LIT } from '../game/world/practiceYardGround';
import { createPracticeYardNavigation, PRACTICE_YARD_DOGS } from '../game/world/practiceYardDogs';
import { Sky } from '../game/world/Sky';
import { createSurfaceMaterials } from '../game/world/surfaces';
import { VILLAGE_GATE_SOLIDS, VillageGate } from '../game/world/VillageGate';
import { createRandom } from '../utils/createRandom';
import { AreaScene, type AreaSceneOptions } from './AreaScene';

/** Fixes the scattering of grass, flowers and clouds, so every visit looks the same. */
const WORLD_SEED = 20261222;

export type PracticeSceneOptions = AreaSceneOptions;

/**
 * A walled practice yard among village houses, with two dogs that live there. It is the test arena
 * for movement, camera and dog behaviour: small, and with a wall, a step or a corner for each case.
 * The game itself plays in the `NeighborhoodScene`; this one opens with `?scene=practice`.
 */
export class PracticeScene extends AreaScene {
  constructor(assets: LoadedAssets<typeof BOOT_ASSETS>, options: PracticeSceneOptions = {}) {
    super(createPracticeArea(assets), options);
  }
}

function createPracticeArea(assets: LoadedAssets<typeof BOOT_ASSETS>): Area {
  const random = createRandom(WORLD_SEED);
  const breeze = createBreeze();
  const materials = createSurfaceMaterials(assets, breeze);
  const yard = buildPracticeYard(materials);
  const gate = new VillageGate(materials);
  const world = new CollisionWorld([...yard.solids, ...VILLAGE_GATE_SOLIDS], PRACTICE_YARD_BOUNDS);
  const sky = new Sky(random);
  const { lane, beds } = PRACTICE_YARD_GROUND;
  const isBare = (x: number, z: number): boolean =>
    Math.abs(x) >= lane && world.groundHeight(x, z, 0.25, Infinity) === 0;

  const daylight = createDaylight(PRACTICE_YARD_LIT);

  const ground = createGround(assets.paving, materials, PRACTICE_YARD_GROUND.plan);
  const vegetation = createVegetation(random, beds, isBare, () => 0, breeze);

  const object = new Group();
  object.name = 'practice-area';
  object.add(
    sky.object,
    ground,
    vegetation.object,
    daylight.object,
    buildSurroundings(materials),
    gate.object,
    yard.object,
  );
  return {
    object,
    world,
    spawn: PRACTICE_YARD_SPAWN,
    navigation: createPracticeYardNavigation(world),
    dogs: PRACTICE_YARD_DOGS,
    animals: [],
    folk: [],
    waters: [],
    pastimes: NO_PASTIMES,
    life: NO_LIFE,
    leaves: null,
    homesteads: [],
    neighbours: [],
    school: null,
    glowAt: () => null,
    river: null,
    tet: null,
    fair: null,
    // A dog that chases can be got away from here too; there is no safe zone, route or notice,
    // and nothing to find.
    encounters: NO_ENCOUNTER_RULES,
    notices: [],
    finds: NO_FINDS,
    bicycle: null,
    stands: [],
    story: NO_STORY,
    secrets: {},
    // The yard from above its gate; nobody strolls through a test arena.
    title: {
      focus: { x: 0, y: 1, z: -6 },
      distance: 15,
      height: 7,
      yaw: 0.3,
      swing: 0.2,
      period: 24,
      aside: 4,
      below: 3,
      stroll: null,
    },
    surfaceAt: surfaceOf(PRACTICE_YARD_GROUND.plan),
    surf: null,
    ditches: null,
    homeward: null,
    setQuality({ shadowMapSize, grass }) {
      daylight.setShadowMapSize(shadowMapSize);
      vegetation.setDensity(grass);
    },
    setDusk(dusk) {
      daylight.setDusk(dusk);
      sky.setDusk(dusk);
    },
    setWeather(weather) {
      daylight.setWeather(weather);
      sky.setWeather(weather);
      breeze.uGale.value = weather.gloom;
    },
    setSlumber() {
      // Nobody lives here.
    },
    pose(time, around) {
      gate.pose(time);
      sky.pose(time, around);
      breeze.uTime.value = time;
    },
    cull() {
      // It is small: all of it is always drawn.
    },
  };
}
