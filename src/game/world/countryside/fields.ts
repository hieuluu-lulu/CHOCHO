import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';
import type { PaddyField } from '../createPaddies';
import { cutPlots, overlaps, putToWork, type PaddyWork } from '../paddy/paddyPlots';
import { depthInside, Landscape, type Hollow } from '../terrain/Landscape';
import { EAST_HOLLOWS, EAST_RISES } from './eastLayout';
import { ISLET_HOLLOWS } from './isletLayout';
import {
  COUNTRY_CLEARINGS,
  COUNTRY_FIELDS,
  COUNTRY_RISES,
  COUNTRY_WATER,
  COUNTRY_WAYS,
} from './layout';

/** Fixes how the fields are cut up and what grows in them. */
const FIELD_SEED = 1905;
/** How deep one sinks into a paddy, and into a canal. */
const PADDY_DEPTH = 0.12;
const CANAL_DEPTH = 0.36;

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
  { x: -8, z: -60, done: 'seedling', left: 'bare', share: 0.52 },
  { x: -44, z: -70, done: 'stubble', left: 'gold', share: 0.45 },
  // Along the way past the market and xóm Đồng, and by the bamboo bridge.
  { x: 107, z: -23, done: 'stubble', left: 'gold', share: 0.55 },
  { x: 50, z: -144, done: 'seedling', left: 'bare', share: 0.5 },
  // Right across the ditch, where whoever sets out from the gate sees them.
  { x: 12, z: 18, done: 'seedling', left: 'bare', share: 0.5 },
  { x: -20, z: 18, done: 'stubble', left: 'gold', share: 0.42 },
  { x: 98, z: 18, done: 'seedling', left: 'bare', share: 0.55 },
  { x: 150, z: 18, done: 'stubble', left: 'gold', share: 0.5 },
];

/** The paddies one can walk among, plot by plot. The bunds between them are left as they are. */
export const COUNTRY_PADDIES: readonly PaddyField[] = (() => {
  const random = createRandom(FIELD_SEED);
  return COUNTRY_FIELDS.map((field) => ({
    id: field.id,
    plots: putToWork(
      cutPlots(field, random).filter(
        (plot) =>
          !COUNTRY_CLEARINGS.some((clearing) => overlaps(plot, clearing)) && !isOnHill(plot),
      ),
      FIELD_WORKS,
    ),
  }));
})();

const hollows: readonly Hollow[] = [
  ...COUNTRY_PADDIES.flatMap(({ plots }) =>
    plots.map(({ minX, maxX, minZ, maxZ }) => ({ minX, maxX, minZ, maxZ, depth: PADDY_DEPTH })),
  ),
  ...COUNTRY_WATER.map((water) => ({ ...water, depth: CANAL_DEPTH })),
  ...EAST_HOLLOWS,
  ...ISLET_HOLLOWS,
];

/** The lie of the land from the river to the eastern canal. The hamlet itself is level. */
export const COUNTRY_LANDSCAPE = new Landscape({
  ways: COUNTRY_WAYS,
  rises: COUNTRY_RISES,
  hollows,
});
