import { BufferGeometry, Color, Float32BufferAttribute, MathUtils } from 'three';

/**
 * Sculpting: a body is described by how far any point is from its surface, negative inside, so
 * that limbs grow out of a trunk instead of being stuck onto it. `sculpt` puts a skin over it.
 */
export type Distance = (x: number, y: number, z: number) => number;
type Point = readonly [x: number, y: number, z: number];

/** Both together, the seam between them filled over a width of about `soft`. */
export function join(a: number, b: number, soft: number): number {
  const near = Math.max(soft - Math.abs(a - b), 0) / soft;
  return Math.min(a, b) - near * near * soft * 0.25;
}

/** What is left of `a` after `b` has been carved out of it, with a rim as soft as that. */
export function carve(a: number, b: number, soft: number): number {
  return -join(-a, b, soft);
}

/** An egg around a point, with a radius of its own along every axis. */
export function egg([cx, cy, cz]: Point, [rx, ry, rz]: Point): Distance {
  return (x, y, z) => {
    const [dx, dy, dz] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    const near = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (near < 1e-6) return -Math.min(rx, ry, rz);
    const slope = Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2);
    return (near * (near - 1)) / slope;
  };
}

/** A limb from one point to another, thicker at one end than at the other. */
export function limb([ax, ay, az]: Point, [bx, by, bz]: Point, from: number, to: number): Distance {
  const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
  const square = ux * ux + uy * uy + uz * uz;
  return (x, y, z) => {
    const [px, py, pz] = [x - ax, y - ay, z - az];
    const at = MathUtils.clamp((px * ux + py * uy + pz * uz) / square, 0, 1);
    const [dx, dy, dz] = [px - ux * at, py - uy * at, pz - uz * at];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (from + (to - from) * at);
  };
}

/** One material of a sculpture. */
export interface Layer {
  readonly distance: Distance;
  readonly color: string;
  /** How strongly it shines: gilt does, cloth and hair hardly. */
  readonly gloss: number;
}

export interface Sculpture {
  readonly layers: readonly Layer[];
  readonly min: Point;
  readonly max: Point;
  /** Size of the cells the skin is made of: features smaller than two of them are lost. */
  readonly cell: number;
  /** The colour that gathers in hollows, and the one that shines where light falls. */
  readonly shade: string;
  readonly shine: string;
  /** Seen from the front alone: what faces straight back is left out. */
  readonly backless?: boolean;
}

/** Where the light on a sculpture comes from: above and in front, a little to one side. */
const LIGHT = [0.32, 0.72, -0.62] as const;
/** How far away something may be that keeps the light from a spot. */
const HOLLOWS = [0.025, 0.06, 0.14] as const;

/**
 * The skin of a sculpture, smooth, with its colours, the shadows in its folds and the shine on its
 * curves baked in. Every cell of a grid that the surface runs through gets one corner, where the
 * surface crosses its edges on average; corners of neighbouring cells make up the faces.
 */
export function sculpt(sculpture: Sculpture): BufferGeometry {
  const { layers, min, max, cell } = sculpture;
  const [nx, ny, nz] = [0, 1, 2].map(
    (axis) => Math.ceil(((max[axis] ?? 0) - (min[axis] ?? 0)) / cell) + 1,
  ) as [number, number, number];
  const distance: Distance = (x, y, z) => {
    let nearest = Infinity;
    for (const layer of layers) nearest = Math.min(nearest, layer.distance(x, y, z));
    return nearest;
  };
  const field = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += 1)
    for (let j = 0; j < ny; j += 1)
      for (let i = 0; i < nx; i += 1)
        field[at(i, j, k)] = distance(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);

  const corners: number[] = [];
  const cornerOf = new Int32Array(field.length).fill(-1);
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        const crossing = crossingOf(field, at, i, j, k);
        if (!crossing) continue;
        cornerOf[at(i, j, k)] = corners.length / 3;
        corners.push(
          min[0] + (i + crossing[0]) * cell,
          min[1] + (j + crossing[1]) * cell,
          min[2] + (k + crossing[2]) * cell,
        );
      }

  /** Four corners each, so turned that the outside is in front. */
  const quads: number[] = [];
  const quad = (inside: boolean, a: number, b: number, c: number, d: number): void => {
    for (const at of inside ? [a, b, c, d] : [a, d, c, b]) quads.push(cornerOf[at] ?? 0);
  };
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1) {
        const here = (field[at(i, j, k)] ?? 0) < 0;
        if (here !== (field[at(i + 1, j, k)] ?? 0) < 0)
          quad(here, at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
        if (here !== (field[at(i, j + 1, k)] ?? 0) < 0)
          quad(here, at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1));
        if (here !== (field[at(i, j, k + 1)] ?? 0) < 0)
          quad(here, at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
      }
  return finish(corners, quads, sculpture, distance);
}

const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((from) =>
  [1, 2, 4].filter((axis) => (from & axis) === 0).map((axis) => [from, from | axis] as const),
);

/** Where the surface runs through a cell, in cells from its first corner; null if it does not. */
function crossingOf(
  field: Float32Array,
  at: (i: number, j: number, k: number) => number,
  i: number,
  j: number,
  k: number,
): readonly [number, number, number] | null {
  const value = (corner: number): number =>
    field[at(i + (corner & 1), j + ((corner >> 1) & 1), k + ((corner >> 2) & 1))] ?? 0;
  let [x, y, z, count] = [0, 0, 0, 0];
  for (const [from, to] of EDGES) {
    const [a, b] = [value(from), value(to)];
    if (a < 0 === b < 0) continue;
    const share = a / (a - b);
    const along = (bit: number): number => {
      const [start, end] = [(from >> bit) & 1, (to >> bit) & 1];
      return start + (end - start) * share;
    };
    x += along(0);
    y += along(1);
    z += along(2);
    count += 1;
  }
  return count === 0 ? null : [x / count, y / count, z / count];
}

/** Gives every corner the way it faces and its colour. */
function finish(
  corners: number[],
  quads: number[],
  { layers, shade, shine, cell, backless = false }: Sculpture,
  distance: Distance,
): BufferGeometry {
  const count = corners.length / 3;
  const [normals, colors] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const tones = layers.map((layer) => new Color(layer.color));
  const [dark, light] = [new Color(shade), new Color(shine)];
  const color = new Color();
  // A little wider than the cells, so that a fold is one sweep of light and not a row of teeth.
  const step = cell * 0.9;
  for (let corner = 0; corner < count; corner += 1) {
    const [x, y, z] = corners.slice(corner * 3, corner * 3 + 3) as [number, number, number];
    let nx = distance(x + step, y, z) - distance(x - step, y, z);
    let ny = distance(x, y + step, z) - distance(x, y - step, z);
    let nz = distance(x, y, z + step) - distance(x, y, z - step);
    const length = Math.hypot(nx, ny, nz) || 1;
    [nx, ny, nz] = [nx / length, ny / length, nz / length];
    normals.set([nx, ny, nz], corner * 3);

    let [nearest, best] = [Infinity, 0];
    layers.forEach((layer, index) => {
      const away = layer.distance(x, y, z);
      if (away < nearest) [nearest, best] = [away, index];
    });
    let hollow = 0;
    for (const reach of HOLLOWS)
      hollow +=
        Math.max(reach - distance(x + nx * reach, y + ny * reach, z + nz * reach), 0) / reach;
    const facing = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    color
      .copy(tones[best] ?? dark)
      .lerp(dark, MathUtils.clamp(hollow * 0.55 - facing * 0.12, 0, 0.85))
      .lerp(
        light,
        Math.max(facing, 0) ** 6 * (layers[best]?.gloss ?? 0) * MathUtils.clamp(1 - hollow, 0, 1),
      );
    color.toArray(colors, corner * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const behind = (corner: number): boolean => (normals[corner * 3 + 2] ?? 0) > 0.45;
  const alike = (a: number, b: number): number =>
    [0, 1, 2].reduce(
      (sum, axis) => sum + (normals[a * 3 + axis] ?? 0) * (normals[b * 3 + axis] ?? 0),
      0,
    );
  const shown: number[] = [];
  for (let at = 0; at < quads.length; at += 4) {
    const [a, b, c, d] = quads.slice(at, at + 4) as [number, number, number, number];
    if (backless && behind(a) && behind(b) && behind(c) && behind(d)) continue;
    // Folded along the crease, not across it.
    if (alike(a, c) > alike(b, d)) shown.push(a, b, c, a, c, d);
    else shown.push(a, b, d, b, c, d);
  }
  geometry.setIndex(shown);
  return geometry;
}

/** The front of a sculpture at some height and distance from its middle: where a line lies on it. */
export function frontOf(
  distance: Distance,
  x: number,
  y: number,
  from: number,
  to: number,
): number {
  let z = from;
  for (let step = 0; step < 60 && z < to; step += 1) {
    const away = distance(x, y, z);
    if (away < 0.0005) break;
    z += away * 0.8;
  }
  return z;
}
