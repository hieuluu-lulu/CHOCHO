import { BufferGeometry, Float32BufferAttribute, type BufferAttribute } from 'three';

/** Whatever lies no higher than this lies on the ground, or under it. */
const GROUND = 0.001;
/** A face looks straight down if this much of it does. */
const DOWN = 0.99;
/** The square of twice the area of a face that has collapsed into a line, or nearly. */
const NOTHING = 1e-20;

/**
 * A shape in world coordinates without what nobody can ever see of it: the undersides that rest on
 * level ground, of boxes, posts and jars, and the faces that have collapsed into a line, as at the
 * pole of a ball. Its shadow stays the same as well, since the sun does not get in from below. A
 * shape that has none is given back as it is, any other is taken apart into triangles.
 */
export function withoutUndersides(geometry: BufferGeometry): BufferGeometry {
  const { index } = geometry;
  const spots = geometry.getAttribute('position').array;
  const count = index ? index.count : spots.length / 3;
  const kept = new Uint32Array(count);
  let size = 0;
  for (let corner = 0; corner + 2 < count; corner += 3) {
    const i = index ? index.getX(corner) : corner;
    const j = index ? index.getX(corner + 1) : corner + 1;
    const k = index ? index.getX(corner + 2) : corner + 2;
    if (isUnseen(spots, i * 3, j * 3, k * 3)) continue;
    kept[size] = i;
    kept[size + 1] = j;
    kept[size + 2] = k;
    size += 3;
  }
  if (size === count) return geometry;
  const rest = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes))
    rest.setAttribute(name, pick(attribute as BufferAttribute, kept, size));
  return rest;
}

function isUnseen(spots: ArrayLike<number>, i: number, j: number, k: number): boolean {
  const [x, y, z] = [spots[i] ?? 0, spots[i + 1] ?? 0, spots[i + 2] ?? 0];
  const [jy, ky] = [spots[j + 1] ?? 0, spots[k + 1] ?? 0];
  const [ax, ay, az] = [(spots[j] ?? 0) - x, jy - y, (spots[j + 2] ?? 0) - z];
  const [bx, by, bz] = [(spots[k] ?? 0) - x, ky - y, (spots[k + 2] ?? 0) - z];
  const up = az * bx - ax * bz;
  const area = (ay * bz - az * by) ** 2 + up ** 2 + (ax * by - ay * bx) ** 2;
  if (area < NOTHING) return true;
  return Math.max(y, jy, ky) <= GROUND && up < -DOWN * Math.sqrt(area);
}

/** The values of the corners that are left, one after the other. */
function pick(from: BufferAttribute, corners: Uint32Array, count: number): BufferAttribute {
  const { itemSize, array } = from;
  const values = new Float32Array(count * itemSize);
  for (let to = 0; to < count; to += 1) {
    const at = (corners[to] ?? 0) * itemSize;
    for (let item = 0; item < itemSize; item += 1)
      values[to * itemSize + item] = array[at + item] ?? 0;
  }
  return new Float32BufferAttribute(values, itemSize);
}
