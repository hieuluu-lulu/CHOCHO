import { BufferAttribute, BufferGeometry, type TypedArray } from 'three';
import { linearOf } from './linearOf';

export interface ColoredPart {
  readonly geometry: BufferGeometry;
  readonly color: string;
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
}

/**
 * Bakes several positioned shapes into one geometry with vertex colours, so that a rigid object
 * costs one draw call. A shape that has tones of its own keeps them, in the colour of its part.
 * Where one shape has no texture coordinates none keeps them. The corners of every triangle are its
 * own, whether or not the shapes share theirs. The source geometries are consumed.
 *
 * Everything is written once, straight to where it stays: the game merges thousands of shapes
 * before its title is shown.
 */
export function mergeColoredParts(parts: readonly ColoredPart[]): BufferGeometry {
  const merged = new BufferGeometry();
  const first = parts[0]?.geometry;
  if (!first) return merged;
  const total = parts.reduce((sum, { geometry }) => sum + cornersOf(geometry), 0);
  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);

  let at = 0;
  for (const { geometry, color, x = 0, y = 0, z = 0 } of parts) {
    const count = cornersOf(geometry);
    const index = geometry.index?.array ?? null;
    const [spots, ways] = [arrayOf(geometry, 'position'), arrayOf(geometry, 'normal')];
    const tones = geometry.hasAttribute('color') ? arrayOf(geometry, 'color') : null;
    const [red, green, blue] = linearOf(color);
    for (let corner = 0; corner < count; corner += 1) {
      const from = (index ? (index[corner] ?? 0) : corner) * 3;
      const to = (at + corner) * 3;
      positions[to] = (spots[from] ?? 0) + x;
      positions[to + 1] = (spots[from + 1] ?? 0) + y;
      positions[to + 2] = (spots[from + 2] ?? 0) + z;
      const nx = ways[from] ?? 0;
      const ny = ways[from + 1] ?? 0;
      const nz = ways[from + 2] ?? 0;
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      normals[to] = nx / length;
      normals[to + 1] = ny / length;
      normals[to + 2] = nz / length;
      colors[to] = red * (tones ? (tones[from] ?? 1) : 1);
      colors[to + 1] = green * (tones ? (tones[from + 1] ?? 1) : 1);
      colors[to + 2] = blue * (tones ? (tones[from + 2] ?? 1) : 1);
    }
    at += count;
  }
  merged.setAttribute('position', new BufferAttribute(positions, 3));
  merged.setAttribute('normal', new BufferAttribute(normals, 3));
  for (const name of Object.keys(first.attributes))
    if (!merged.hasAttribute(name) && name !== 'color') copyOver(merged, name, parts, total);
  merged.setAttribute('color', new BufferAttribute(colors, 3));
  return merged;
}

/** How many corners all triangles of a shape have. */
const cornersOf = (geometry: BufferGeometry): number =>
  geometry.index?.count ?? geometry.getAttribute('position').count;

function arrayOf(geometry: BufferGeometry, name: string): ArrayLike<number> {
  const attribute = geometry.getAttribute(name);
  if (!(attribute instanceof BufferAttribute)) throw new Error(`A shape without a ${name}`);
  return attribute.array;
}

/** Texture coordinates, and whatever else all of the shapes have, corner for corner. */
function copyOver(
  merged: BufferGeometry,
  name: string,
  parts: readonly ColoredPart[],
  total: number,
): void {
  const having = parts.filter(({ geometry }) => geometry.hasAttribute(name)).length;
  if (having < parts.length) {
    if (name === 'uv') return;
    throw new Error(`Only ${String(having)} of ${String(parts.length)} shapes have a ${name}`);
  }
  const sample = parts[0]?.geometry.getAttribute(name);
  if (!(sample instanceof BufferAttribute)) return;
  const { itemSize, normalized } = sample;
  const Values = sample.array.constructor as new (length: number) => TypedArray;
  const values = new Values(total * itemSize);
  let at = 0;
  for (const { geometry } of parts) {
    const count = cornersOf(geometry);
    const index = geometry.index?.array ?? null;
    const from = arrayOf(geometry, name);
    for (let corner = 0; corner < count; corner += 1) {
      const spot = (index ? (index[corner] ?? 0) : corner) * itemSize;
      for (let item = 0; item < itemSize; item += 1) values[at + item] = from[spot + item] ?? 0;
      at += itemSize;
    }
  }
  merged.setAttribute(name, new BufferAttribute(values, itemSize, normalized));
}
