import { DOG_AI_CONFIG, DOG_PROFILES, YARD_DOGS } from '../../../data/dogs';
import type { DogPlacement } from '../../entities/Dog/Dog';
import type { Waypoint } from '../../navigation/NavGraph';
import type { Spot } from '../../navigation/Spot';
import { spreadWaypoints } from '../../navigation/spreadWaypoints';
import type { Bounds, CollisionWorld } from '../../physics/CollisionWorld';
import { NavigationSystem } from '../../systems/NavigationSystem';
import { DOG_YARD, DOG_YARD_GATE, DOG_YARD_GROUNDS, HEIST_PLACE } from './dogYardLayout';
import { COUNTRY_LANDSCAPE } from './fields';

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

/** And the three of ông Cửu, who guard what they have carried home. */
export const HEIST_DOGS: readonly DogPlacement[] = YARD_DOGS.map((id) => {
  const { x, z, yaw } = HEIST_PLACE.dogs[id];
  return { profile: DOG_PROFILES[id], x, z, facing: yaw };
});

/**
 * What one of them has to know to find its way: the ground that its grid covers, and the spots that
 * no grid would hit, like the middle of a gate.
 */
interface Haunt {
  readonly bounds: Bounds;
  readonly spots: readonly Spot[];
  /** From where the grid spreads, besides its home: what lies between is one of the spots. */
  readonly from?: Spot;
}

/** So far up and down the middle path the three of the yard are at home, with a corner so often. */
const PATH_REACH = 23;
const PATH_PITCH = 4;

/** The middle path where it goes by the yard, corner by corner. */
const PATH_SPOTS: readonly Spot[] = (() => {
  const { ways } = COUNTRY_LANDSCAPE.plan;
  const stations = COUNTRY_LANDSCAPE.stations[ways.findIndex(({ id }) => id === 'middle')] ?? [];
  const spots: Spot[] = [];
  for (const { x, z } of stations) {
    const last = spots.at(-1);
    if (Math.abs(z - DOG_YARD_GATE.z) > PATH_REACH) continue;
    if (!last || Math.hypot(x - last.x, z - last.z) >= PATH_PITCH) spots.push({ x, z });
  }
  return spots;
})();

const inFrontOf = (x: number): Spot => ({ x, z: DOG_YARD_GATE.z });
/** From behind the house into the yard: as wide as the largest of them, with room to spare. */
const BESIDE_THE_JARS: Spot = { x: -13.9, z: -71.6 };
/** The yard with all that lies round it, both its ways out, and the path. */
const YARD_HAUNT: Haunt = {
  bounds: { ...DOG_YARD_GROUNDS, maxX: DOG_YARD_GROUNDS.minX + 27 },
  from: inFrontOf(DOG_YARD.maxX - 1.4),
  spots: [
    inFrontOf(DOG_YARD.maxX - 1.4),
    inFrontOf(DOG_YARD.maxX + 1.4),
    HEIST_PLACE.hole.inside,
    HEIST_PLACE.hole.outside,
    BESIDE_THE_JARS,
    ...PATH_SPOTS,
  ],
};

function hauntOf({ profile, x, z }: DogPlacement): Haunt {
  if (YARD_DOGS.some((id) => id === profile.id)) return YARD_HAUNT;
  const { reach } = YARD;
  const bounds = { minX: x - reach, maxX: x + reach, minZ: z - reach, maxZ: z + reach };
  return { bounds, spots: [] };
}

/** The same dogs, each with its own way of finding its way: they live too far apart to share one. */
export function createCountryDogs(world: CollisionWorld): readonly DogPlacement[] {
  return [...COUNTRY_DOGS, ...HEIST_DOGS].map((placement) => {
    const { profile, x, z } = placement;
    const size = {
      radius: profile.radius,
      height: profile.height,
      stepHeight: DOG_AI_CONFIG.stepHeight,
      maxLinkLength: LINK_LENGTH,
    };
    const { bounds, spots, from = placement } = hauntOf(placement);
    const grid = new Map<string, Waypoint>();
    for (const home of new Set<Spot>([placement, from])) {
      const spread = { ...size, name: profile.id, bounds, pitch: YARD.pitch, home };
      for (const waypoint of spreadWaypoints(world, spread)) grid.set(waypoint.id, waypoint);
    }
    const waypoints: readonly Waypoint[] = [
      ...spots.map((spot, index) => ({ id: `${profile.id}-way-${String(index)}`, ...spot })),
      ...grid.values(),
    ];
    const far = profile.leashRadius + BEYOND;
    const area = { minX: x - far, maxX: x + far, minZ: z - far, maxZ: z + far };
    return { ...placement, nav: new NavigationSystem(world, waypoints, { ...size, area }) };
  });
}
