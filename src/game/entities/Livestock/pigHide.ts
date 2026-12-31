import { Float32BufferAttribute, Vector3, type BufferGeometry } from 'three';
import type { Point } from '../../world/kit/shapes';
import { COVER } from '../Fauna/animalShapes';

/** Black patches, by how deep within one a spot is: more than 0 is black. `at` is on the pig. */
type Patches = (at: Vector3) => number;
const inside = (at: Vector3, middle: Point, reach: Point): number =>
  1 -
  Math.hypot(
    (at.x - middle[0]) / reach[0],
    (at.y - middle[1]) / reach[1],
    (at.z - middle[2]) / reach[2],
  );

/**
 * How two pigs of a sty are told apart. Ụt has a black saddle that hangs down on both sides, a black
 * rump, and a cap with a blaze down the middle of the face. Ỉn has fallen into the ink in three places.
 */
export const PATCHES: Readonly<Record<'trunk' | 'head', readonly [Patches, Patches]>> = {
  // Against the length and the height of the trunk: the rump is at z = 1, the back at y = 1.
  trunk: [
    (at) =>
      Math.max(
        inside(at, [0, 1.1, 0], [1.35, 1.0, 0.36]),
        inside(at, [0, 0.9, 1], [1.5, 1.05, 0.42]),
      ),
    (at) =>
      Math.max(
        inside(at, [0.75, 0.75, -0.35], [0.85, 0.75, 0.3]),
        inside(at, [-0.7, 0.8, 0.42], [0.95, 0.8, 0.34]),
        inside(at, [0.8, 0.35, 0.62], [0.5, 0.4, 0.17]),
      ),
  ],
  // Against the size of the head.
  head: [
    (at) =>
      Math.min(
        inside(at, [0, 0.09, 0.02], [0.26, 0.16, 0.155]),
        Math.abs(at.x) * 14 - 0.32 + (at.z + 0.02) * 6,
      ),
    (at) => inside(at, [0.105, 0.05, -0.1], [0.085, 0.085, 0.085]),
  ],
};

/** Notes at every corner how deep within a patch it lies, for both ways of being patched. */
export function patched(
  geometry: BufferGeometry,
  [one, other]: readonly [Patches, Patches],
  to: (at: Vector3) => Vector3,
): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const covers = geometry.getAttribute('cover');
  const depths = new Float32Array(positions.count * 2).fill(-1);
  const at = new Vector3();
  for (let corner = 0; corner < positions.count; corner += 1) {
    if (covers.getX(corner) !== COVER.hair) continue;
    to(at.fromBufferAttribute(positions, corner));
    depths.set([one(at), other(at)], corner * 2);
  }
  geometry.setAttribute('blot', new Float32BufferAttribute(depths, 2));
  return geometry;
}

/** The same all over: ears and legs are of one colour each. */
export const everywhere = (geometry: BufferGeometry, one: number, other: number): BufferGeometry =>
  patched(geometry, [() => one, () => other], (at) => at);
