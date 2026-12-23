import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';
import { cutPlots, overlaps, type PaddyField } from '../createPaddies';
import { depthInside, Landscape, type Hollow } from '../terrain/Landscape';
import { EAST_HOLLOWS, TEA_HILL } from './eastLayout';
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

/** Whether some of a plot would lie on the tea hill. */
function isOnHill({ minX, maxX, minZ, maxZ }: Bounds): boolean {
  const hill = { ...TEA_HILL, id: '', shape: 'round', run: 1 } as const;
  const x = Math.min(Math.max(hill.x, minX), maxX);
  const z = Math.min(Math.max(hill.z, minZ), maxZ);
  return depthInside(hill, x, z) > 0;
}

/** The paddies one can walk among, plot by plot. The bunds between them are left as they are. */
export const COUNTRY_PADDIES: readonly PaddyField[] = (() => {
  const random = createRandom(FIELD_SEED);
  return COUNTRY_FIELDS.map((field) => ({
    id: field.id,
    plots: cutPlots(field, random).filter(
      (plot) => !COUNTRY_CLEARINGS.some((clearing) => overlaps(plot, clearing)) && !isOnHill(plot),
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
