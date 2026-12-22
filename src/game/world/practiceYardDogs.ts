import { DOG_AI_CONFIG, DOG_PROFILES } from '../../data/dogs';
import type { DogPlacement } from '../entities/Dog/Dog';
import type { Waypoint } from '../navigation/NavGraph';
import type { Bounds, CollisionWorld } from '../physics/CollisionWorld';
import { NavigationSystem } from '../systems/NavigationSystem';

/** Dogs stay inside the yard walls and do not follow the player out through the gate. */
export const PRACTICE_YARD_DOG_AREA: Bounds = { minX: -10.4, maxX: 10.4, minZ: 0.6, maxZ: 21.4 };

/** Waypoints further apart than this are not linked, which keeps routes close to what is drawn. */
export const PRACTICE_YARD_LINK_LENGTH = 8;

/**
 * Hand-placed waypoints of the practice yard: at every corner a dog has to turn, and spread over
 * the open ground. Links are derived from what can be walked in a straight line.
 */
export const PRACTICE_YARD_WAYPOINTS: readonly Waypoint[] = [
  // Along the front wall.
  { id: 'front-far-west', x: -9.6, z: 2.5 },
  { id: 'front-west', x: -5.5, z: 2.5 },
  { id: 'gate', x: 0, z: 2.2 },
  { id: 'front-east', x: 5.5, z: 2.5 },
  { id: 'front-far-east', x: 9.7, z: 2.5 },
  // Around the alley and the wall across its end.
  { id: 'wall-end', x: 3.9, z: 5.2 },
  { id: 'nook', x: 6.6, z: 7 },
  { id: 'alley-south', x: 9.7, z: 3.9 },
  { id: 'alley-mid', x: 9.7, z: 11 },
  { id: 'alley-north', x: 9.7, z: 18.2 },
  // Open ground in the middle, on both sides of the hedge.
  { id: 'centre-south', x: 0, z: 6.5 },
  { id: 'centre', x: 0, z: 11 },
  { id: 'hedge-south', x: 3.2, z: 7.6 },
  { id: 'hedge-north', x: 4.6, z: 11.4 },
  { id: 'east-mid', x: 6.4, z: 13.5 },
  { id: 'north-mid', x: 0.2, z: 16.4 },
  // Around the terrace, its stairs and the crates.
  { id: 'crates-south', x: -5, z: 5 },
  { id: 'terrace-south', x: -8.5, z: 5.2 },
  { id: 'lane-south', x: -10.17, z: 5.6 },
  { id: 'lane-north', x: -10.17, z: 12.4 },
  { id: 'stairs-foot', x: -8, z: 12.7 },
  { id: 'stairs-east', x: -5.8, z: 10.6 },
  { id: 'crates-north', x: -4.6, z: 8.9 },
  { id: 'crates-east', x: -2.6, z: 6.6 },
  // The back of the yard.
  { id: 'west-mid', x: -6.8, z: 15 },
  { id: 'bench-north', x: -10, z: 18.4 },
  { id: 'back-west', x: -6.5, z: 19 },
  { id: 'back-centre', x: -1, z: 19.6 },
  { id: 'back-east', x: 4.5, z: 19.8 },
  { id: 'east-north', x: 6.2, z: 17.6 },
];

/**
 * Both dogs live out of sight of the spawn in the middle of the yard: Vàng in the back corner on
 * the left, Mực by the front wall on the right.
 */
export const PRACTICE_YARD_DOGS: readonly DogPlacement[] = [
  { profile: DOG_PROFILES.vang, x: -6, z: 18.8, facing: -Math.PI * 0.25 },
  { profile: DOG_PROFILES.muc, x: 5.6, z: 2.6, facing: Math.PI * 0.85 },
];

/** Navigation over the yard's solids, with room for the largest of its dogs on every route. */
export function createPracticeYardNavigation(world: CollisionWorld): NavigationSystem {
  const profiles = PRACTICE_YARD_DOGS.map(({ profile }) => profile);
  return new NavigationSystem(world, PRACTICE_YARD_WAYPOINTS, {
    radius: Math.max(...profiles.map(({ radius }) => radius)),
    height: Math.max(...profiles.map(({ height }) => height)),
    stepHeight: DOG_AI_CONFIG.stepHeight,
    area: PRACTICE_YARD_DOG_AREA,
    maxLinkLength: PRACTICE_YARD_LINK_LENGTH,
  });
}
