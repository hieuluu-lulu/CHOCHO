import { DOG_AI_CONFIG, DOG_PROFILES } from '../../../data/dogs';
import type { DogPlacement } from '../../entities/Dog/Dog';
import { spreadWaypoints } from '../../navigation/spreadWaypoints';
import type { CollisionWorld } from '../../physics/CollisionWorld';
import { NavigationSystem } from '../../systems/NavigationSystem';

/** Around its home a dog finds its way by a grid: so far to each side, at this pitch. */
const YARD = { reach: 12, pitch: 3 } as const;
const LINK_LENGTH = 6;
/** Beyond its leash it has nothing to look for, but may end up a little further. */
const BEYOND = 6;

/**
 * The dogs that live by the way round the fields and on the islet, each a few steps from where
 * the bicycles go by: Lu guards the bricks of the kiln, Đốm the middle farm of xóm Đồng, and Mít
 * the orchard over the river.
 */
export const COUNTRY_DOGS: readonly DogPlacement[] = [
  { profile: DOG_PROFILES.lu, x: -19.4, z: -153.6, facing: Math.PI },
  { profile: DOG_PROFILES.dom, x: 99.7, z: -86.4, facing: -Math.PI / 2 },
  { profile: DOG_PROFILES.mit, x: -202.2, z: 32.4, facing: -Math.PI / 2 },
];

/** The same dogs, each with its own way of finding its way: they live too far apart to share one. */
export function createCountryDogs(world: CollisionWorld): readonly DogPlacement[] {
  return COUNTRY_DOGS.map((placement) => {
    const { profile, x, z } = placement;
    const size = {
      radius: profile.radius,
      height: profile.height,
      stepHeight: DOG_AI_CONFIG.stepHeight,
      maxLinkLength: LINK_LENGTH,
    };
    const { reach, pitch } = YARD;
    const waypoints = spreadWaypoints(world, {
      ...size,
      name: profile.id,
      bounds: { minX: x - reach, maxX: x + reach, minZ: z - reach, maxZ: z + reach },
      pitch,
      home: placement,
    });
    const far = profile.leashRadius + BEYOND;
    const area = { minX: x - far, maxX: x + far, minZ: z - far, maxZ: z + far };
    return { ...placement, nav: new NavigationSystem(world, waypoints, { ...size, area }) };
  });
}
