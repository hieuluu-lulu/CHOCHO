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
    const dx = (x - cx) / rx;
    const dy = (y - cy) / ry;
    const dz = (z - cz) / rz;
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
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const at = MathUtils.clamp((px * ux + py * uy + pz * uz) / square, 0, 1);
    const dx = px - ux * at;
    const dy = py - uy * at;
    const dz = pz - uz * at;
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

/** So many cells to a side are looked at together. */
const BLOCK = 4;
/**
 * A block of cells is left out if its middle is this many times as far from the surface as from its
 * own corners. A true distance would allow for 1; those of eggs, folds and joins are only nearly so.
 */
const CLEAR = 3;

/** A sculpture before it is painted. */
export interface Carving {
  readonly geometry: BufferGeometry;
  /** For every corner the layer that it belongs to, the share of shadow on it, and that of shine. */
  readonly layers: Uint8Array;
  readonly shadows: Float64Array;
  readonly shines: Float64Array;
}

/**
 * The skin of a sculpture, smooth, with its colours, the shadows in its folds and the shine on its
 * curves baked in.
 */
export const sculpt = (sculpture: Sculpture): BufferGeometry =>
  painted(
    chisel(sculpture),
    sculpture.layers.map(({ color }) => color),
    sculpture,
  );

/** The same shape in other colours costs next to nothing: one for each layer. */
export function painted(
  { geometry, layers, shadows, shines }: Carving,
  tones: readonly string[],
  { shade, shine }: Pick<Sculpture, 'shade' | 'shine'>,
): BufferGeometry {
  const paints = tones.map((tone) => new Color(tone));
  const [dark, light] = [new Color(shade), new Color(shine)];
  const color = new Color();
  const colors = new Float32Array(layers.length * 3);
  for (let corner = 0; corner < layers.length; corner += 1)
    color
      .copy(paints[layers[corner] ?? 0] ?? dark)
      .lerp(dark, shadows[corner] ?? 0)
      .lerp(light, shines[corner] ?? 0)
      .toArray(colors, corner * 3);
  const result = new BufferGeometry();
  result.setIndex(geometry.index);
  for (const [name, attribute] of Object.entries(geometry.attributes))
    result.setAttribute(name, attribute);
  result.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return result;
}

/**
 * Carves a sculpture. Every cell of a grid that the surface runs through gets one corner, where the
 * surface crosses its edges on average; corners of neighbouring cells make up the faces.
 */
export function chisel(sculpture: Sculpture): Carving {
  const { layers, min, max, cell } = sculpture;
  const [nx, ny, nz] = [0, 1, 2].map(
    (axis) => Math.ceil(((max[axis] ?? 0) - (min[axis] ?? 0)) / cell) + 1,
  ) as [number, number, number];
  const distances = layers.map((layer) => layer.distance);
  const distance: Distance = (x, y, z) => {
    let nearest = Infinity;
    for (const far of distances) {
      const away = far(x, y, z);
      if (away < nearest) nearest = away;
    }
    return nearest;
  };
  const field = measure(distance, [nx, ny, nz], min, cell);

  const corners: number[] = [];
  const cornerOf = new Int32Array(field.length).fill(-1);
  const crossing = { x: 0, y: 0, z: 0 };
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        const at = i + nx * (j + ny * k);
        if (!crosses(field, at, nx, nx * ny, crossing)) continue;
        cornerOf[at] = corners.length / 3;
        corners.push(
          min[0] + (i + crossing.x) * cell,
          min[1] + (j + crossing.y) * cell,
          min[2] + (k + crossing.z) * cell,
        );
      }

  /** Four corners each, so turned that the outside is in front. */
  const quads: number[] = [];
  const quad = (inside: boolean, a: number, b: number, c: number, d: number): void => {
    quads.push(
      cornerOf[a] ?? 0,
      cornerOf[inside ? b : d] ?? 0,
      cornerOf[c] ?? 0,
      cornerOf[inside ? d : b] ?? 0,
    );
  };
  const [row, sheet] = [nx, nx * ny];
  for (let k = 1; k < nz - 1; k += 1)
    for (let j = 1; j < ny - 1; j += 1)
      for (let i = 1; i < nx - 1; i += 1) {
        const at = i + nx * (j + ny * k);
        const here = (field[at] ?? 0) < 0;
        if (here !== (field[at + 1] ?? 0) < 0)
          quad(here, at - row - sheet, at - sheet, at, at - row);
        if (here !== (field[at + row] ?? 0) < 0) quad(here, at - 1 - sheet, at - 1, at, at - sheet);
        if (here !== (field[at + sheet] ?? 0) < 0) quad(here, at - 1 - row, at - row, at, at - 1);
      }
  return finish(corners, quads, sculpture, distances, distance);
}

/**
 * The distance at every corner of the grid. Most of it is nowhere near the surface, where all that
 * counts is on which side of it one is.
 */
function measure(
  distance: Distance,
  [nx, ny, nz]: Point,
  [minX, minY, minZ]: Point,
  cell: number,
): Float32Array {
  const field = new Float32Array(nx * ny * nz);
  const half = ((BLOCK - 1) / 2) * cell;
  const clear = half * Math.sqrt(3) * CLEAR;
  for (let fromK = 0; fromK < nz; fromK += BLOCK)
    for (let fromJ = 0; fromJ < ny; fromJ += BLOCK)
      for (let fromI = 0; fromI < nx; fromI += BLOCK) {
        const middle = distance(
          minX + fromI * cell + half,
          minY + fromJ * cell + half,
          minZ + fromK * cell + half,
        );
        const far = Math.abs(middle) > clear;
        for (let k = fromK; k < Math.min(fromK + BLOCK, nz); k += 1)
          for (let j = fromJ; j < Math.min(fromJ + BLOCK, ny); j += 1)
            for (let i = fromI; i < Math.min(fromI + BLOCK, nx); i += 1)
              field[i + nx * (j + ny * k)] = far
                ? middle
                : distance(minX + i * cell, minY + j * cell, minZ + k * cell);
      }
  return field;
}

/** The twelve edges of a cell: the corners that they run between, whose bits say where each is. */
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((from) =>
  [1, 2, 4].filter((axis) => (from & axis) === 0).map((axis) => [from, from | axis] as const),
);
const values = new Float64Array(8);

/** Whether the surface runs through a cell, and where, in cells from its first corner. */
function crosses(
  field: Float32Array,
  at: number,
  row: number,
  sheet: number,
  crossing: { x: number; y: number; z: number },
): boolean {
  let inside = 0;
  for (let corner = 0; corner < 8; corner += 1) {
    const along = (corner & 1) + ((corner >> 1) & 1) * row + ((corner >> 2) & 1) * sheet;
    const value = field[at + along] ?? 0;
    values[corner] = value;
    if (value < 0) inside += 1;
  }
  if (inside === 0 || inside === 8) return false;
  let x = 0;
  let y = 0;
  let z = 0;
  let count = 0;
  for (const edge of EDGES) {
    const from = edge[0];
    const to = edge[1];
    const a = values[from] ?? 0;
    const b = values[to] ?? 0;
    if (a < 0 === b < 0) continue;
    const share = a / (a - b);
    x += (from & 1) + ((to & 1) - (from & 1)) * share;
    y += ((from >> 1) & 1) + (((to >> 1) & 1) - ((from >> 1) & 1)) * share;
    z += ((from >> 2) & 1) + (((to >> 2) & 1) - ((from >> 2) & 1)) * share;
    count += 1;
  }
  crossing.x = x / count;
  crossing.y = y / count;
  crossing.z = z / count;
  return true;
}

/** Tells for every corner which way it faces, and how much light and shadow there is on it. */
function finish(
  corners: number[],
  quads: number[],
  { layers, cell, backless = false }: Sculpture,
  distances: readonly Distance[],
  distance: Distance,
): Carving {
  const count = corners.length / 3;
  const normals = new Float32Array(count * 3);
  const layerOf = new Uint8Array(count);
  const [shadows, shines] = [new Float64Array(count), new Float64Array(count)];
  // A little wider than the cells, so that a fold is one sweep of light and not a row of teeth.
  const step = cell * 0.9;
  for (let corner = 0; corner < count; corner += 1) {
    const x = corners[corner * 3] ?? 0;
    const y = corners[corner * 3 + 1] ?? 0;
    const z = corners[corner * 3 + 2] ?? 0;
    let nx = distance(x + step, y, z) - distance(x - step, y, z);
    let ny = distance(x, y + step, z) - distance(x, y - step, z);
    let nz = distance(x, y, z + step) - distance(x, y, z - step);
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    normals[corner * 3] = nx;
    normals[corner * 3 + 1] = ny;
    normals[corner * 3 + 2] = nz;

    let nearest = Infinity;
    let best = 0;
    for (let layer = 0; layer < distances.length; layer += 1) {
      const away = distances[layer]?.(x, y, z) ?? Infinity;
      if (away >= nearest) continue;
      nearest = away;
      best = layer;
    }
    let hollow = 0;
    for (const reach of HOLLOWS)
      hollow +=
        Math.max(reach - distance(x + nx * reach, y + ny * reach, z + nz * reach), 0) / reach;
    const facing = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    layerOf[corner] = best;
    shadows[corner] = MathUtils.clamp(hollow * 0.55 - facing * 0.12, 0, 0.85);
    shines[corner] =
      Math.max(facing, 0) ** 6 * (layers[best]?.gloss ?? 0) * MathUtils.clamp(1 - hollow, 0, 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(count * 2), 2));
  const behind = (corner: number): boolean => (normals[corner * 3 + 2] ?? 0) > 0.45;
  const alike = (a: number, b: number): number =>
    (normals[a * 3] ?? 0) * (normals[b * 3] ?? 0) +
    (normals[a * 3 + 1] ?? 0) * (normals[b * 3 + 1] ?? 0) +
    (normals[a * 3 + 2] ?? 0) * (normals[b * 3 + 2] ?? 0);
  const shown: number[] = [];
  for (let at = 0; at < quads.length; at += 4) {
    const a = quads[at] ?? 0;
    const b = quads[at + 1] ?? 0;
    const c = quads[at + 2] ?? 0;
    const d = quads[at + 3] ?? 0;
    if (backless && behind(a) && behind(b) && behind(c) && behind(d)) continue;
    // Folded along the crease, not across it.
    if (alike(a, c) > alike(b, d)) shown.push(a, b, c, a, c, d);
    else shown.push(a, b, d, b, c, d);
  }
  geometry.setIndex(shown);
  return { geometry, layers: layerOf, shadows, shines };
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
