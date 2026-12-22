import {
  CylinderGeometry,
  LatheGeometry,
  PlaneGeometry,
  Quaternion,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three';

/** A point in a prop's own coordinates. */
export type Point = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);

/** Surface of revolution around Y from `[radius, height]` pairs. */
export function turned(
  profile: readonly (readonly [number, number])[],
  segments: number,
): LatheGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments,
  );
}

/** Gives every face its own flat normal, for shapes with few, deliberate sides. */
export function faceted(geometry: BufferGeometry): BufferGeometry {
  const result = geometry.index ? geometry.toNonIndexed() : geometry;
  result.computeVertexNormals();
  return result;
}

/**
 * Open-ended tube from one point to another, for frames, rods and limbs. `endRadius` tapers it
 * towards `to`.
 */
export function tube(
  from: Point,
  to: Point,
  radius: number,
  sides = 5,
  endRadius = radius,
): CylinderGeometry {
  const start = new Vector3(...from);
  const along = new Vector3(...to).sub(start);
  const length = along.length();
  const geometry = new CylinderGeometry(endRadius, radius, length, sides, 1, true);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, along.normalize()));
  const middle = start.addScaledVector(along, length / 2);
  geometry.translate(middle.x, middle.y, middle.z);
  return geometry;
}

/**
 * Corrugated sheet standing in the XY plane and facing +Z, its folds running upwards and about
 * `pitch` apart. The same sheet turned around Y is its exact back, so two of them make a sheet
 * that can be seen from both sides.
 */
export function corrugated(
  width: number,
  height: number,
  pitch: number,
  depth: number,
): BufferGeometry {
  // An odd number of folds makes the profile its own mirror image when it is turned around.
  const folds = Math.max(Math.round((width / pitch - 1) / 2) * 2 + 1, 3);
  const sheet = new PlaneGeometry(width, height, folds, 1);
  const positions = sheet.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const column = i % (folds + 1);
    positions.setZ(i, column % 2 === 0 ? depth : -depth);
  }
  return faceted(sheet);
}
