import { Vector3 } from 'three';
import { icosahedron } from '../../../utils/ellipsoid';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { shaded } from './loft';
import { faceted } from './shapes';
import { seedAt } from './variation';

/** Whatever is higher than one can climb blocks at least up to here. */
const OUT_OF_REACH = 2.4;
const CLIMBED = 1.12;
/** So many planes have split a rock. */
const CUTS = 11;
/** The sea has blackened it up to here. */
const TIDE = 0.55;

export interface RockOptions extends Offset {
  /** Half its width. */
  readonly size: number;
  /** Its height as a share of its width. */
  readonly tall?: number;
  readonly solid?: boolean;
}

/**
 * Tảng đá: a boulder as the sea leaves it, split along a few planes and worn round between them,
 * pale on top and black with weed at its foot.
 */
export function addRock(
  world: WorldBuilder,
  { size, tall = 0.7, solid = true, ...origin }: RockOptions,
): void {
  world.place(origin, (prop) => {
    addBoulder(prop, size, tall, seedAt(origin.x ?? 0, origin.z ?? 0, size));
    if (!solid) return;
    const height = size * tall * 1.3;
    prop.solidCylinder(size * 0.84, height > CLIMBED ? Math.max(height, OUT_OF_REACH) : height);
  });
}

function addBoulder(prop: PropBuilder, size: number, tall: number, seed: number): void {
  const random = createRandom(seed);
  const cuts = Array.from({ length: CUTS }, () => ({
    towards: new Vector3(random() - 0.5, random() * 0.9 - 0.25, random() - 0.5).normalize(),
    away: 0.62 + random() * 0.3,
  }));
  const rock = icosahedron(1, size > 0.7 ? 3 : 2);
  const positions = rock.getAttribute('position');
  const spot = new Vector3();
  for (let corner = 0; corner < positions.count; corner += 1) {
    spot.fromBufferAttribute(positions, corner);
    for (const { towards, away } of cuts) {
      const over = spot.dot(towards) - away;
      if (over > 0) spot.addScaledVector(towards, -over * 0.88);
    }
    const lumps = Math.sin(spot.x * 5.1 + seed) * Math.sin(spot.z * 4.3 + 1) * 0.035;
    spot.multiplyScalar(1 + lumps);
    positions.setXYZ(corner, spot.x * size, spot.y * size * tall * 1.5, spot.z * size);
  }
  const turned = faceted(rock).rotateY(random() * Math.PI * 2);
  const light = 0.9 + random() * 0.2;
  prop.shape(
    shaded(turned, ({ x, y, z }, normal) => {
      const grain = Math.sin(x * 9 + y * 13) * Math.sin(z * 11) * 0.05;
      const wet = Math.min(Math.max(y / TIDE, 0), 1);
      const tone = light * (0.8 + normal.y * 0.24 + grain) * (0.5 + wet * 0.5);
      // Weed grows where it is wet.
      return [tone * (0.86 + wet * 0.14), tone * (0.98 + (1 - wet) * 0.06), tone * 0.96];
    }),
    PALETTE.rock,
    { y: size * tall * 0.16 },
  );
}
