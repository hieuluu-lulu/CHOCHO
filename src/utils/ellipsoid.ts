import { BufferAttribute, BufferGeometry, IcosahedronGeometry } from 'three';

/** Balls 1 in radius by how finely they are cut. */
const cut = new Map<number, IcosahedronGeometry>();

function cutBall(detail: number): IcosahedronGeometry {
  const known = cut.get(detail);
  if (known) return known;
  const made = new IcosahedronGeometry(1, detail);
  cut.set(detail, made);
  return made;
}

/**
 * A ball of triangles stretched to so much along each axis, as `new IcosahedronGeometry(1, detail)
 * .scale(x, y, z)` is. A village has thousands of them, fruit and fists and heads, and cutting one
 * takes far longer than stretching it.
 */
export function ellipsoid(x: number, y: number, z: number, detail = 1): BufferGeometry {
  const { position, normal, uv } = cutBall(detail).attributes as Record<
    'position' | 'normal' | 'uv',
    BufferAttribute
  >;
  const [spots, ways] = [new Float32Array(position.array), new Float32Array(normal.array)];
  for (let at = 0; at < spots.length; at += 3) {
    spots[at] = (spots[at] ?? 0) * x;
    spots[at + 1] = (spots[at + 1] ?? 0) * y;
    spots[at + 2] = (spots[at + 2] ?? 0) * z;
    const nx = (ways[at] ?? 0) / x;
    const ny = (ways[at + 1] ?? 0) / y;
    const nz = (ways[at + 2] ?? 0) / z;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    ways[at] = nx / length;
    ways[at + 1] = ny / length;
    ways[at + 2] = nz / length;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(spots, 3));
  geometry.setAttribute('normal', new BufferAttribute(ways, 3));
  geometry.setAttribute('uv', uv.clone());
  return geometry;
}

/** The same as `new IcosahedronGeometry(radius, detail)`. */
export const icosahedron = (radius: number, detail = 0): BufferGeometry =>
  ellipsoid(radius, radius, radius, detail);
