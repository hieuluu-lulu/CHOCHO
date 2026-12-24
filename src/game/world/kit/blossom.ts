import { Vector3 } from 'three';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder } from '../WorldBuilder';

/**
 * Flowers over the top and the street side of a clump of leaves of the given radius, facing -Z and
 * up; none reaches more than `radius` from its middle.
 */
export function addBlossom(
  prop: PropBuilder,
  color: string,
  radius: number,
  { x = 0, y = 0, z = 0 }: Offset,
  count = 5,
): void {
  const random = createRandom(Math.abs(Math.round((x * 9.7 + y * 5.1 + z * 3.3) * 1000)) + 3);
  const flowers = new Leaves();
  for (let index = 0; index < count; index += 1) {
    const across = ((index + 0.5) / count - 0.5) * 2;
    const out = new Vector3(across * 0.9, 0.25 + random() * 0.8, -0.7 - random() * 0.4).normalize();
    const size = radius * (0.26 + random() * 0.1);
    const right = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
      .cross(out)
      .normalize();
    const up = new Vector3().crossVectors(out, right).multiplyScalar(size);
    flowers.card(
      CELLS.blossom,
      out.clone().multiplyScalar(radius * 0.72),
      right.multiplyScalar(size),
      up,
      out,
      { shade: 1.05 + random() * 0.3 },
    );
  }
  prop.sheet(flowers.build(), color, { x, y, z });
}
