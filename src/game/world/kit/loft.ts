import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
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
  const wide = grid[0]?.length ?? 1;
  const sides = wide - 1;
  const count = grid.length * wide;
  const [spots, ways] = [new Float64Array(count * 3), new Float64Array(count * 3)];
  const uvs = new Float32Array(count * 2);
  grid.forEach((ring, index) => {
    ring.forEach((spot, side) => {
      const corner = index * wide + side;
      spot.toArray(spots, corner * 3);
      uvs[corner * 2] = side / sides;
      uvs[corner * 2 + 1] = along[index] ?? 0;
    });
  });
  const faces: number[] = [];
  const lean = (corner: number, x: number, y: number, z: number): void => {
    ways[corner * 3] = (ways[corner * 3] ?? 0) + x;
    ways[corner * 3 + 1] = (ways[corner * 3 + 1] ?? 0) + y;
    ways[corner * 3 + 2] = (ways[corner * 3 + 2] ?? 0) + z;
  };
  const add = (first: number, second: number, third: number): void => {
    const [a, b, c] = [first * 3, second * 3, third * 3];
    const x = spots[a] ?? 0;
    const y = spots[a + 1] ?? 0;
    const z = spots[a + 2] ?? 0;
    const [ux, uy, uz] = [(spots[b] ?? 0) - x, (spots[b + 1] ?? 0) - y, (spots[b + 2] ?? 0) - z];
    const [vx, vy, vz] = [(spots[c] ?? 0) - x, (spots[c + 1] ?? 0) - y, (spots[c + 2] ?? 0) - z];
    // As long as the face is large, so that slivers have no say in the shade.
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    faces.push(first, second, third);
    for (let index = faces.length - 3; index < faces.length; index += 1) {
      const corner = faces[index] ?? 0;
      lean(corner, nx, ny, nz);
      // Round the seam and at a closed end the corners lie on one another.
      const side = corner % wide;
      if (side === 0) lean(corner + sides, nx, ny, nz);
      if (side === sides) lean(corner - sides, nx, ny, nz);
    }
  };
  for (let from = 0; from + wide < count; from += wide) {
    for (let corner = from; corner < from + sides; corner += 1) {
      add(corner, corner + wide + 1, corner + 1);
      add(corner, corner + wide, corner + wide + 1);
    }
  }
  for (const end of [0, grid.length - 1]) {
    const [first, second] = [grid[end]?.[0], grid[end]?.[1]];
    if (!first || !second || first.distanceToSquared(second) > 1e-12) continue;
    let [x, y, z] = [0, 0, 0];
    for (let at = end * wide * 3; at < (end + 1) * wide * 3; at += 3) {
      x += ways[at] ?? 0;
      y += ways[at + 1] ?? 0;
      z += ways[at + 2] ?? 0;
    }
    for (let side = 0; side < wide; side += 1) ways.set([x, y, z], (end * wide + side) * 3);
  }
  for (let at = 0; at < ways.length; at += 3) {
    const [x, y, z] = [ways[at] ?? 0, ways[at + 1] ?? 0, ways[at + 2] ?? 0];
    const length = Math.max(Math.sqrt(x * x + y * y + z * z), 1e-9);
    ways[at] = x / length;
    ways[at + 1] = y / length;
    ways[at + 2] = z / length;
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(faces);
  geometry.setAttribute('position', new Float32BufferAttribute(spots, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(ways, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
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
  const { array: spots } = geometry.getAttribute('position');
  const { array: ways } = geometry.getAttribute('normal');
  const [spot, normal] = [new Vector3(), new Vector3()];
  const colors = new Float32Array(spots.length);
  for (let at = 0; at < spots.length; at += 3) {
    const value = tone(spot.fromArray(spots, at), normal.fromArray(ways, at));
    const plain = typeof value === 'number';
    colors[at] = plain ? value : value[0];
    colors[at + 1] = plain ? value : value[1];
    colors[at + 2] = plain ? value : value[2];
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}
