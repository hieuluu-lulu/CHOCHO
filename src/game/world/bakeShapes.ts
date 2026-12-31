import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Sphere,
  Vector3,
} from 'three';
import { linearOf } from '../../utils/linearOf';
import { isUnseen } from './undersides';

/** A shape, and where it goes: stretched first, then turned around Y, then moved. */
export interface PlacedShape {
  /** Is only read, so that many may share one. */
  readonly geometry: BufferGeometry;
  readonly color: string;
  /** How much longer it is along each axis; null as it is. */
  readonly scale: readonly [x: number, y: number, z: number] | null;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** Of one flat colour: its texture coordinates are all 0, whatever the geometry says. */
  readonly blank: boolean;
}

/** Shapes that become one mesh. */
export interface ShapeGroup {
  readonly shapes: readonly PlacedShape[];
  /** Laid out on the sheet of leaves, and not on a texture that repeats. */
  readonly onSheet: boolean;
}

export interface BakedGroups {
  /** One for each group, in their order; null for one of which there is nothing to see. */
  readonly groups: readonly (BufferGeometry | null)[];
  /**
   * All of them at once, to cast their shadow: the same numbers over again, which take up no more
   * room. Leaves let the sun through, so it knows where they lie on their sheet.
   */
  readonly whole: BufferGeometry;
}

/** The longest index that takes two bytes. */
const SHORT = 0xffff;

/**
 * Room to write in while nobody knows yet how much of it will be left. It is kept from one bake to
 * the next, for a village is baked in a hundred pieces.
 */
class Slate {
  positions = new Float32Array(0);
  normals = new Int8Array(0);
  colors = new Uint16Array(0);
  bright = new Float32Array(0);
  sheet = new Uint16Array(0);
  tiles = new Float32Array(0);
  corners = new Uint32Array(0);
  /** The corners of one shape that are left, and which one each of all of them has become. */
  kept = new Uint32Array(0);
  became = new Int32Array(0);

  /** Makes room for so many vertices, and for triangles with so many corners. */
  fit(vertices: number, corners: number): void {
    if (this.kept.length < vertices) {
      const room = Math.ceil(vertices * 1.25);
      this.positions = new Float32Array(room * 3);
      this.normals = new Int8Array(room * 4);
      this.colors = new Uint16Array(room * 4);
      this.bright = new Float32Array(0);
      this.sheet = new Uint16Array(room * 2);
      this.tiles = new Float32Array(room * 2);
      this.kept = new Uint32Array(room);
      this.became = new Int32Array(room);
    }
    if (this.corners.length < corners) this.corners = new Uint32Array(Math.ceil(corners * 1.25));
  }
}
const slate = new Slate();

/**
 * Bakes shapes into one mesh for each group. All of them share one set of numbers, in which every
 * vertex is written once and straight to where it stays, and of which every group draws a part.
 * What nobody can ever see is left out, see `isUnseen`.
 *
 * A vertex takes 28 bytes: a direction needs no more than a byte for each axis, and a colour or a
 * spot on the sheet of leaves no more than two. Only what repeats over a wall is told in full.
 */
export function bakeShapes(groups: readonly ShapeGroup[]): BakedGroups {
  let [vertices, corners, tiled] = [0, 0, 0];
  for (const { shapes, onSheet } of groups)
    for (const { geometry } of shapes) {
      const count = geometry.getAttribute('position').count;
      vertices += count;
      corners += geometry.index?.count ?? count;
      if (!onSheet) tiled += count;
    }
  slate.fit(vertices, corners);
  // Brighter than white is a little of what the sun has bleached; two bytes cannot say that.
  const bright = groups.some(({ shapes }) => shapes.some(isBright));
  if (bright && slate.bright.length < vertices * 3) slate.bright = new Float32Array(vertices * 3);

  const pen: Pen = { vertex: 0, corner: 0, bright };
  const spans = new Map<ShapeGroup, Span>();
  // What has a texture comes first: nothing else needs the long coordinates of one.
  const ordered =
    tiled > 0 ? [...groups].sort((a, b) => Number(a.onSheet) - Number(b.onSheet)) : groups;
  let tiles = 0;
  for (const group of ordered) {
    const [vertex, corner] = [pen.vertex, pen.corner];
    for (const shape of group.shapes) write(shape, group.onSheet, pen);
    if (!group.onSheet) tiles = pen.vertex;
    spans.set(group, {
      vertex,
      corner,
      vertices: pen.vertex - vertex,
      corners: pen.corner - corner,
    });
  }

  const { vertex: count, corner: end } = pen;
  const position = new BufferAttribute(slate.positions.slice(0, count * 3), 3);
  const normal = padded(slate.normals.slice(0, count * 4));
  const color = bright
    ? new BufferAttribute(slate.bright.slice(0, count * 3), 3)
    : padded(slate.colors.slice(0, count * 4));
  const sheet = new BufferAttribute(slate.sheet.slice(0, count * 2), 2, true);
  const tile = tiles > 0 ? new BufferAttribute(slate.tiles.slice(0, tiles * 2), 2) : null;
  const all = slate.corners.subarray(0, end);
  const index = new BufferAttribute(count > SHORT ? all.slice() : new Uint16Array(all), 1);

  const shared = (uv: BufferAttribute, { vertex, vertices: many }: Span): BufferGeometry => {
    const geometry = new BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', position);
    geometry.setAttribute('uv', uv);
    bound(geometry, position.array as Float32Array, vertex, vertex + many);
    return geometry;
  };
  const drawn = groups.map((group) => {
    const span = spans.get(group);
    if (!span || span.corners === 0) return null;
    const geometry = shared(group.onSheet ? sheet : (tile ?? sheet), span);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('color', color);
    if (span.corners < end) geometry.setDrawRange(span.corner, span.corners);
    return geometry;
  });
  return {
    groups: drawn,
    whole: shared(sheet, { vertex: 0, corner: 0, vertices: count, corners: end }),
  };
}

/** The room that a shape takes up where it was put, or a little more; into `target`. */
export function reachOf({ geometry, scale, x, y, z, yaw }: PlacedShape, target: Box3): Box3 {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox ?? target;
  const [sx, sy, sz] = scale ?? UNSTRETCHED;
  // As far as it reaches from its own middle axis, whichever way it is turned.
  const wide = Math.max(Math.abs(min.x), Math.abs(max.x)) * Math.abs(sx);
  const deep = Math.max(Math.abs(min.z), Math.abs(max.z)) * Math.abs(sz);
  const cos = Math.abs(Math.cos(yaw));
  const sin = Math.abs(Math.sin(yaw));
  const [alongX, alongZ] = [wide * cos + deep * sin, wide * sin + deep * cos];
  const [low, high] = [Math.min(min.y * sy, max.y * sy), Math.max(min.y * sy, max.y * sy)];
  target.min.set(x - alongX, y + low, z - alongZ);
  target.max.set(x + alongX, y + high, z + alongZ);
  return target;
}
const UNSTRETCHED = [1, 1, 1] as const;

/**
 * What one mesh draws, in numbers of its own that begin with its first triangle and that nobody
 * shares: for whoever goes on working on the shape.
 */
export function takenOut(geometry: BufferGeometry): BufferGeometry {
  const { index, drawRange } = geometry;
  const all = index?.count ?? geometry.getAttribute('position').count;
  const count = Math.min(all - drawRange.start, drawRange.count);
  const own = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { itemSize } = attribute;
    const values = new Float32Array(count * itemSize);
    for (let corner = 0; corner < count; corner += 1) {
      const from = drawRange.start + corner;
      const vertex = index ? index.getX(from) : from;
      for (let item = 0; item < itemSize; item += 1)
        values[corner * itemSize + item] = attribute.getComponent(vertex, item);
    }
    own.setAttribute(name, new BufferAttribute(values, itemSize));
  }
  return own;
}

/** The part of all numbers that is one group's. */
interface Span {
  readonly vertex: number;
  readonly corner: number;
  readonly vertices: number;
  readonly corners: number;
}

/** How far the slate is written on. */
interface Pen {
  vertex: number;
  corner: number;
  readonly bright: boolean;
}

/** Three numbers for each vertex and one that says nothing: graphics cards read in fours. */
const padded = (numbers: Int8Array | Uint16Array): InterleavedBufferAttribute =>
  new InterleavedBufferAttribute(new InterleavedBuffer(numbers, 4), 3, 0, true);

function isBright({ geometry, color }: PlacedShape): boolean {
  if (!geometry.hasAttribute('color')) return false;
  const tones = arrayOf(geometry, 'color');
  const paint = linearOf(color);
  let most = 0;
  for (let at = 0; at < tones.length; at += 1) {
    const value = (tones[at] ?? 0) * (paint[at % 3] ?? 0);
    if (value > most) most = value;
  }
  return most > 1;
}

function arrayOf(geometry: BufferGeometry, name: string): ArrayLike<number> {
  const attribute = geometry.getAttribute(name);
  if (!(attribute instanceof BufferAttribute)) throw new Error(`A shape without a ${name}`);
  return attribute.array;
}

function write(shape: PlacedShape, onSheet: boolean, pen: Pen): void {
  const { geometry, scale } = shape;
  const { positions, normals, corners, kept, became } = slate;
  const spots = arrayOf(geometry, 'position');
  const count = spots.length / 3;
  const base = pen.vertex;
  const cos = Math.cos(shape.yaw);
  const sin = Math.sin(shape.yaw);
  const sx = scale ? scale[0] : 1;
  const sy = scale ? scale[1] : 1;
  const sz = scale ? scale[2] : 1;
  for (let from = 0, to = base * 3; from < count * 3; from += 3, to += 3) {
    const x = (spots[from] ?? 0) * sx;
    const z = (spots[from + 2] ?? 0) * sz;
    positions[to] = x * cos + z * sin + shape.x;
    positions[to + 1] = (spots[from + 1] ?? 0) * sy + shape.y;
    positions[to + 2] = z * cos - x * sin + shape.z;
  }

  const index = geometry.index?.array ?? null;
  const total = index ? index.length : count;
  const start = pen.corner;
  let end = start;
  for (let corner = 0; corner + 2 < total; corner += 3) {
    const i = base + (index ? (index[corner] ?? 0) : corner);
    const j = base + (index ? (index[corner + 1] ?? 0) : corner + 1);
    const k = base + (index ? (index[corner + 2] ?? 0) : corner + 2);
    if (isUnseen(positions, i * 3, j * 3, k * 3)) continue;
    corners[end] = i;
    corners[end + 1] = j;
    corners[end + 2] = k;
    end += 3;
  }
  pen.corner = end;
  if (end === start) return;

  // Where faces are left out, so are the vertices that nothing else has a use for.
  let left = count;
  if (end - start < total) {
    became.fill(-1, 0, count);
    left = 0;
    for (let corner = start; corner < end; corner += 1) {
      const old = (corners[corner] ?? 0) - base;
      let now = became[old] ?? -1;
      if (now < 0) {
        now = left;
        became[old] = now;
        kept[now] = old;
        left += 1;
      }
      corners[corner] = base + now;
    }
    move(positions, base, kept, left);
  } else for (let vertex = 0; vertex < count; vertex += 1) kept[vertex] = vertex;
  pen.vertex = base + left;

  const ways = arrayOf(geometry, 'normal');
  for (let vertex = 0; vertex < left; vertex += 1) {
    const from = (kept[vertex] ?? 0) * 3;
    const nx = (ways[from] ?? 0) / sx;
    const ny = (ways[from + 1] ?? 0) / sy;
    const nz = (ways[from + 2] ?? 0) / sz;
    const most = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    const to = (base + vertex) * 4;
    normals[to] = Math.round((nx * cos + nz * sin) * most);
    normals[to + 1] = Math.round(ny * most);
    normals[to + 2] = Math.round((nz * cos - nx * sin) * most);
  }
  paint(shape, base, left, pen.bright);
  layOut(shape, onSheet, base, left);
}

const brought = { numbers: new Float32Array(0) };

/** Closes the gaps between the vertices that are left. They may have changed places. */
function move(positions: Float32Array, base: number, kept: Uint32Array, left: number): void {
  if (brought.numbers.length < left * 3) brought.numbers = new Float32Array(left * 6);
  const { numbers } = brought;
  for (let vertex = 0; vertex < left; vertex += 1) {
    const from = (base + (kept[vertex] ?? 0)) * 3;
    numbers[vertex * 3] = positions[from] ?? 0;
    numbers[vertex * 3 + 1] = positions[from + 1] ?? 0;
    numbers[vertex * 3 + 2] = positions[from + 2] ?? 0;
  }
  positions.set(numbers.subarray(0, left * 3), base * 3);
}

/** The colour of a shape, in the tones that it has of its own. */
function paint(shape: PlacedShape, base: number, left: number, bright: boolean): void {
  const { geometry } = shape;
  const { kept } = slate;
  const [red, green, blue] = linearOf(shape.color);
  const tones = geometry.hasAttribute('color') ? arrayOf(geometry, 'color') : null;
  const [colors, wide] = bright ? [slate.bright, 3] : [slate.colors, 4];
  // Whole numbers are cut off, not rounded, when they are written.
  const [full, half] = bright ? [1, 0] : [0xffff, 0.5];
  for (let vertex = 0; vertex < left; vertex += 1) {
    const from = (kept[vertex] ?? 0) * 3;
    const to = (base + vertex) * wide;
    colors[to] = red * (tones ? (tones[from] ?? 1) : 1) * full + half;
    colors[to + 1] = green * (tones ? (tones[from + 1] ?? 1) : 1) * full + half;
    colors[to + 2] = blue * (tones ? (tones[from + 2] ?? 1) : 1) * full + half;
  }
}

function layOut(shape: PlacedShape, onSheet: boolean, base: number, left: number): void {
  const { sheet, tiles, kept } = slate;
  if (shape.blank || !onSheet) sheet.fill(0, base * 2, (base + left) * 2);
  if (shape.blank) return;
  const from = arrayOf(shape.geometry, 'uv');
  const to = onSheet ? sheet : tiles;
  const [full, half] = onSheet ? [0xffff, 0.5] : [1, 0];
  for (let vertex = 0; vertex < left; vertex += 1) {
    const at = (kept[vertex] ?? 0) * 2;
    to[(base + vertex) * 2] = (from[at] ?? 0) * full + half;
    to[(base + vertex) * 2 + 1] = (from[at + 1] ?? 0) * full + half;
  }
}

/** How far a part of the vertices reaches; of all of them it would tell what others share. */
function bound(geometry: BufferGeometry, spots: Float32Array, from: number, to: number): void {
  let [minX, minY, minZ] = [Infinity, Infinity, Infinity];
  let [maxX, maxY, maxZ] = [-Infinity, -Infinity, -Infinity];
  for (let at = from * 3; at < to * 3; at += 3) {
    const x = spots[at] ?? 0;
    const y = spots[at + 1] ?? 0;
    const z = spots[at + 2] ?? 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const box = new Box3(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
  const center = box.getCenter(new Vector3());
  let square = 0;
  for (let at = from * 3; at < to * 3; at += 3) {
    const x = (spots[at] ?? 0) - center.x;
    const y = (spots[at + 1] ?? 0) - center.y;
    const z = (spots[at + 2] ?? 0) - center.z;
    const away = x * x + y * y + z * z;
    if (away > square) square = away;
  }
  geometry.boundingBox = box;
  geometry.boundingSphere = new Sphere(center, Math.sqrt(square));
}
