import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';
import type { PaddyField } from '../createPaddies';
import { cutPlots, leaveOut, overlaps, putToWork, type PaddyWork } from '../paddy/paddyPlots';
import { bankFor, joinChannels } from '../terrain/Channel';
import { depthInside, Landscape, type Hollow } from '../terrain/Landscape';
import { DOG_YARD_GROUNDS, DOG_YARD_VERGE } from './dogYardLayout';
import { EAST_HOLLOWS, EAST_RISES, PLANK_BRIDGE } from './eastLayout';
import { FRIENDS_GROUNDS, FRIENDS_YARDS } from './friendsLaneLayout';
import { GROVE_BRIDGE, GROVE_HOLLOWS } from './groveLayout';
import { HAMLET_SITES } from './hamletLayout';
import { ISLET_HOLLOWS } from './isletLayout';
import { COAST } from './seaLayout';
import { FAIR_GROUNDS, YARD_GROUNDS } from './southLayout';
import {
  BRIDGE,
  COUNTRY_CLEARINGS,
  COUNTRY_FIELDS,
  COUNTRY_RISES,
  COUNTRY_WATER,
  COUNTRY_WAYS,
} from './layout';

/** Fixes how the fields are cut up and what grows in them. */
const FIELD_SEED = 1905;
/** How deep one sinks into a paddy, and how far below the land the bed of a canal lies. */
const PADDY_DEPTH = 0.12;
const CANAL_DEPTH = 0.74;

const TEA_HILLS = EAST_RISES.filter(({ hill }) => hill);

/** Whether some of a plot would lie on one of the tea hills. */
function isOnHill({ minX, maxX, minZ, maxZ }: Bounds): boolean {
  return TEA_HILLS.some((hill) => {
    const x = Math.min(Math.max(hill.x, minX), maxX);
    const z = Math.min(Math.max(hill.z, minZ), maxZ);
    return depthInside(hill, x, z) > 0;
  });
}

/** Where people are at work in them: at the seedlings, or cutting what is ripe. */
export const FIELD_WORKS: readonly PaddyWork[] = [
  // Beside the middle path, just behind the hamlet, and by the way round in the west.
  { x: -8, z: -55, done: 'seedling', left: 'bare', share: 0.52 },
  { x: -44, z: -70, done: 'stubble', left: 'gold', share: 0.45 },
  // Along the way past the market and xóm Đồng, and by the bamboo bridge.
  { x: 107, z: -23, done: 'stubble', left: 'gold', share: 0.55 },
  { x: 50, z: -144, done: 'seedling', left: 'bare', share: 0.5 },
  // Right across the ditch, where whoever sets out from the gate sees them, on either side.
  { x: 12, z: 18, done: 'seedling', left: 'bare', share: 0.5 },
  { x: -4, z: 18, done: 'stubble', left: 'gold', share: 0.52 },
  { x: 98, z: 18, done: 'seedling', left: 'bare', share: 0.55 },
  { x: 150, z: 18, done: 'stubble', left: 'gold', share: 0.5 },
];

/** Ground that is built on: south of the road, beside the hamlet, and behind it. */
const BUILT: readonly Bounds[] = [
  YARD_GROUNDS,
  FAIR_GROUNDS,
  ...HAMLET_SITES.map(({ grounds }) => grounds),
  FRIENDS_GROUNDS,
  FRIENDS_YARDS,
  DOG_YARD_GROUNDS,
  DOG_YARD_VERGE,
];

/**
 * The paddies one can walk among, plot by plot. The bunds between them are left as they are. All
 * fields are cut up, those too that become something else: they share the dice.
 */
export const COUNTRY_PADDIES: readonly PaddyField[] = (() => {
  const random = createRandom(FIELD_SEED);
  return COUNTRY_FIELDS.map((field) => ({
    id: field.id,
    plots: putToWork(
      BUILT.reduce(
        (plots, grounds) => plots.flatMap((plot) => leaveOut(plot, grounds)),
        cutPlots(field, random).filter(
          (plot) =>
            !COUNTRY_CLEARINGS.some((clearing) => overlaps(plot, clearing)) && !isOnHill(plot),
        ),
      ),
      FIELD_WORKS,
    ),
  })).filter(({ plots }) => plots.length > 0);
})();

const hollows: readonly Hollow[] = [
  ...COUNTRY_PADDIES.flatMap(({ plots }) =>
    plots.map(({ minX, maxX, minZ, maxZ }) => ({ minX, maxX, minZ, maxZ, depth: PADDY_DEPTH })),
  ),
  ...EAST_HOLLOWS,
  ...ISLET_HOLLOWS,
  ...GROVE_HOLLOWS,
];

/** The canals and ditches. */
export const COUNTRY_CHANNELS = joinChannels(
  COUNTRY_WATER.map((water) => ({ ...water, depth: CANAL_DEPTH, bank: bankFor(water) })),
);

/** The lie of the land from the river to the sea. The hamlet itself is level. */
export const COUNTRY_LANDSCAPE = new Landscape({
  ways: COUNTRY_WAYS,
  rises: COUNTRY_RISES,
  hollows,
  channels: COUNTRY_CHANNELS,
  bridges: [BRIDGE, PLANK_BRIDGE, GROVE_BRIDGE],
  coast: COAST,
});
