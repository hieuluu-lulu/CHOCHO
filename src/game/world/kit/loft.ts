import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { onSheet, type Cell } from '../foliage/atlas';
import type { Point } from './shapes';

/** A cross-section of a body or a limb: where its middle is and how far it reaches from there. */
export interface Ring {
  readonly at: Point;
  readonly wide: number;
  /** Up and down reach; `down` as far as `up` unless told. */
  readonly up: number;
  readonly down?: number;
}

export interface LoftOptions {
  readonly sides?: number;
  /** What counts as up for the rings; something that the line of the body never points along. */
  readonly up?: Point;
  /** Swells or shrinks a ring at an angle, in radians from its right side over its top. */
  readonly swell?: (angle: number, along: number) => number;
}

/**
 * A smooth skin drawn over cross-sections: a trunk, a neck, the whole body of a buffalo. A first
 * or last ring without size closes the end. Its texture coordinates run once round and once
 * along; `wrap` lays them on the sheet of leaves and bark.
 */
export function loft(
  rings: readonly Ring[],
  { sides = 10, up = [0, 1, 0], swell = () => 1 }: LoftOptions = {},
): BufferGeometry {
  const middles = rings.map(({ at }) => new Vector3(...at));
  const upright = new Vector3(...up);
  const lengths = [0];
  middles.slice(1).forEach((middle, index) => {
    lengths.push((lengths[index] ?? 0) + middle.distanceTo(middles[index] ?? middle));
  });
  const total = Math.max(lengths.at(-1) ?? 1, 1e-6);

  const grid = rings.map((ring, index): Vector3[] => {
    const middle = middles[index] ?? new Vector3();
    const line = new Vector3()
      .subVectors(middles[index + 1] ?? middle, middles[index - 1] ?? middle)
      .normalize();
    const right = new Vector3().crossVectors(line, upright).normalize();
    const over = new Vector3().crossVectors(right, line).normalize();
    const along = (lengths[index] ?? 0) / total;
    return Array.from({ length: sides + 1 }, (_, side) => {
      const angle = ((side % sides) / sides) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const reach = swell(angle, along);
      return middle
        .clone()
        .addScaledVector(right, cos * ring.wide * reach)
        .addScaledVector(over, sin * (sin > 0 ? ring.up : (ring.down ?? ring.up)) * reach);
    });
  });
  return skin(
    grid,
    lengths.map((length) => length / total),
  );
}

/**
 * Joins the rings of a grid of corners, with one soft normal at every corner. The last corner of a
 * ring is its first one again; `along` is how far each ring is along the shape, from 0 to 1.
 */
export function skin(
  grid: readonly (readonly Vector3[])[],
  along: readonly number[],
): BufferGeometry {
  const sides = (grid[0]?.length ?? 1) - 1;
  const normals = grid.map((ring) => ring.map(() => new Vector3()));
  const faces: (readonly [ring: number, side: number])[][] = [];
  const [edge, other] = [new Vector3(), new Vector3()];
  const add = (...corners: (readonly [number, number])[]): void => {
    const [a, b, c] = corners.map(([ring, side]) => grid[ring]?.[side]);
    if (!a || !b || !c) return;
    // As long as the face is large, so that slivers have no say in the shade.
    const normal = edge.subVectors(b, a).cross(other.subVectors(c, a));
    if (normal.lengthSq() < 1e-14) return;
    faces.push(corners);
    for (const [ring, side] of corners) {
      normals[ring]?.[side]?.add(normal);
      // Round the seam and at a closed end the corners lie on one another.
      if (side === 0) normals[ring]?.[sides]?.add(normal);
      if (side === sides) normals[ring]?.[0]?.add(normal);
    }
  };
  for (let ring = 0; ring + 1 < grid.length; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      add([ring, side], [ring + 1, side + 1], [ring, side + 1]);
      add([ring, side], [ring + 1, side], [ring + 1, side + 1]);
    }
  }
  for (const end of [0, grid.length - 1]) {
    const [first, second] = [grid[end]?.[0], grid[end]?.[1]];
    if (!first || !second || first.distanceToSquared(second) > 1e-12) continue;
    const sum = new Vector3();
    for (const normal of normals[end] ?? []) sum.add(normal);
    for (const normal of normals[end] ?? []) normal.copy(sum);
  }

  const [positions, directions, uvs]: number[][] = [[], [], []];
  for (const corners of faces) {
    for (const [ring, side] of corners) {
      const [spot, normal] = [grid[ring]?.[side], normals[ring]?.[side]];
      if (!spot || !normal) continue;
      positions?.push(spot.x, spot.y, spot.z);
      const length = Math.max(normal.length(), 1e-9);
      directions?.push(normal.x / length, normal.y / length, normal.z / length);
      uvs?.push(side / sides, along[ring] ?? 0);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions ?? [], 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(directions ?? [], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs ?? [], 2));
  return geometry;
}

/** Lays a skin on a picture of the sheet, `times` along it, to and fro so that no seam shows. */
export function wrap(geometry: BufferGeometry, cell: Cell, times = 1): BufferGeometry {
  const uvs = geometry.getAttribute('uv');
  for (let corner = 0; corner < uvs.count; corner += 1) {
    const along = uvs.getY(corner) * times;
    const turn = Math.floor(along);
    const part = along - turn;
    uvs.setXY(corner, ...onSheet(cell, uvs.getX(corner), turn % 2 === 0 ? part : 1 - part));
  }
  return geometry;
}

/** Gives every corner a tone of its own, by where it is and which way it looks. */
export function shaded(
  geometry: BufferGeometry,
  tone: (spot: Vector3, normal: Vector3) => number | readonly [number, number, number],
): BufferGeometry {
  const [positions, normals] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const [spot, normal] = [new Vector3(), new Vector3()];
  const colors = new Float32Array(positions.count * 3);
  for (let corner = 0; corner < positions.count; corner += 1) {
    const value = tone(
      spot.fromBufferAttribute(positions, corner),
      normal.fromBufferAttribute(normals, corner),
    );
    colors.set(typeof value === 'number' ? [value, value, value] : value, corner * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}
