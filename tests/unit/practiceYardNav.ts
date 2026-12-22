import { DOG_PROFILES } from '../../src/data/dogs';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { NavigationSystem } from '../../src/game/systems/NavigationSystem';
import { buildPracticeYard, PRACTICE_YARD_BOUNDS } from '../../src/game/world/buildPracticeYard';
import { createPracticeYardNavigation } from '../../src/game/world/practiceYardDogs';
import { VILLAGE_GATE_SOLIDS } from '../../src/game/world/VillageGate';
import { createFakeMaterials } from './fakeAssets';

const PROFILES = Object.values(DOG_PROFILES);
export const LARGEST_DOG = {
  radius: Math.max(...PROFILES.map(({ radius }) => radius)),
  height: Math.max(...PROFILES.map(({ height }) => height)),
};

/** The practice yard as the game sets it up for dogs: its solids and the navigation over them. */
export function createPracticeYardNav(): { world: CollisionWorld; nav: NavigationSystem } {
  const solids = [...buildPracticeYard(createFakeMaterials()).solids, ...VILLAGE_GATE_SOLIDS];
  const world = new CollisionWorld(solids, PRACTICE_YARD_BOUNDS);
  return { world, nav: createPracticeYardNavigation(world) };
}
