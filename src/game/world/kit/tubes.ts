import { CylinderGeometry, Quaternion, Vector3, type BufferGeometry } from 'three';

export type Point3 = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);

/** Straight round bar between two points, for frames, rails and brackets. */
export function tubeBetween(from: Point3, to: Point3, radius: number, sides = 6): BufferGeometry {
  const start = new Vector3(...from);
  const axis = new Vector3(...to).sub(start);
  const length = axis.length();
  // Open-ended: bars run into whatever they join, so their ends are never seen.
  const tube = new CylinderGeometry(radius, radius, length, sides, 1, true);
  tube.applyQuaternion(new Quaternion().setFromUnitVectors(UP, axis.normalize()));
  return tube.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
}
