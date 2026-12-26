import { Float32BufferAttribute, SphereGeometry, type BufferGeometry, type Vector3 } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { Facets } from '../../world/kit/facets';
import { loft, shaded, type LoftOptions, type Ring } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';

/**
 * How a part follows the animal: which way of moving in `FaunaView` it is given. A `shin` hangs
 * from the end of a leg and bends at the knee. A `fold` is a pair of folded wings, and is there
 * while the `wing`s are not. A `lid` goes with the head, and is there while the eyes are shut.
 */
export type PartRole = 'body' | 'head' | 'lid' | 'tail' | 'leg' | 'shin' | 'wing' | 'fold';

/** One rigid part, drawn once for every place an animal has it at. */
export interface AnimalPart {
  readonly role: PartRole;
  /** In the part's own coordinates, its joint at the origin. */
  readonly geometry: BufferGeometry;
  /** Where the joints are on the animal. Legs step in turn; wings are the left and the right one. */
  readonly joints: readonly Point[];
  /** Where a shin hangs from the leg whose joint it shares. */
  readonly knee?: Point;
  /** Only animals with a coat of this number have it, like a rooster his tail. */
  readonly only?: number;
  /** Which leg its first one is, if the hind legs are shaped otherwise than the forelegs. */
  readonly first?: number;
}

/**
 * What covers a shape: nothing, single long feathers, small ones that lie over one another, or
 * short hair. Bare skin, beaks and eyes keep their own colour; all else takes the coat's.
 */
export const COVER = { skin: 0, quills: 0.5, feathers: 1, hair: 2 } as const;

/** A shape of an animal: a coloured part and what covers it. */
export interface Pelt extends ColoredPart {
  readonly cover?: number;
  /** Rows of feathers along the shape, and feathers round it. */
  readonly feathers?: readonly [rows: number, round: number];
}

/** Lengths along Z, half-widths, and how far up and down a cross-section reaches from its height. */
export type Section = readonly [z: number, y: number, wide: number, up: number, down: number];

/** A body, a neck or a beak along Z, from its cross-sections. */
export function hull(sections: readonly Section[], options: LoftOptions = {}): BufferGeometry {
  return loft(
    sections.map(([z, y, wide, up, down]): Ring => ({ at: [0, y, z], wide, up, down })),
    options,
  );
}

/**
 * Rows of numbers joined by a curve, with `steps` rows from one to the next. From `sizes` on a row
 * counts how thick the shape is there: a row without size at an end closes it round.
 */
function curved(
  rows: readonly (readonly number[])[],
  steps: number,
  sizes: number,
): readonly (readonly number[])[] {
  /** What lies beyond an end is its neighbour mirrored, so that the curve comes in upright. */
  const at = (row: number, column: number): number => {
    const inside = row >= 0 && row < rows.length;
    const value = rows[inside ? row : row < 0 ? 1 : rows.length - 2]?.[column] ?? 0;
    return inside || column < sizes ? value : -value;
  };
  const dense: (readonly number[])[] = [];
  for (let row = 0; row + 1 < rows.length; row += 1)
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      dense.push(
        (rows[row] ?? []).map((_, column) => {
          const [a, b, c, d] = [-1, 0, 1, 2].map((next) => at(row + next, column));
          const value = spline(a ?? 0, b ?? 0, c ?? 0, d ?? 0, t);
          return column < sizes ? value : Math.max(value, 0);
        }),
      );
    }
  dense.push(rows.at(-1) ?? []);
  return dense;
}

/** The curve of Catmull and Rom from `b` to `c`. */
const spline = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 *
  (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * (b - c) + d - a) * t ** 3);

/** A body like `hull`, but with no corner in its line. */
export function smoothHull(
  sections: readonly Section[],
  steps: number,
  options: LoftOptions = {},
): BufferGeometry {
  return loft(
    curved(sections, steps, 2).map(([z = 0, y = 0, wide = 0, up = 0, down = 0]): Ring => {
      return { at: [0, y, z], wide, up, down };
    }),
    options,
  );
}

/** A limb like `limb`, but with no corner in its line. */
export function smoothLimb(
  stations: readonly (readonly [number, number, number, number, number])[],
  steps: number,
  sides = 8,
): BufferGeometry {
  return loft(
    curved(stations, steps, 3).map(([x = 0, y = 0, z = 0, wide = 0, up = 0]): Ring => {
      return { at: [x, y, z], wide, up };
    }),
    { sides, up: [0, 0, -1] },
  );
}

/** A limb from its middle line and its girth there: `[x, y, z, across, along]`. */
export function limb(
  stations: readonly (readonly [number, number, number, number, number])[],
  sides = 8,
): BufferGeometry {
  return loft(
    stations.map(([x, y, z, wide, deep]): Ring => ({ at: [x, y, z], wide, up: deep })),
    { sides, up: [0, 0, -1] },
  );
}

export function ball(x: number, y: number, z: number, segments = 8, rings = 6): BufferGeometry {
  return new SphereGeometry(1, segments, rings).scale(x, y, z);
}

/** An eye with a spark of the sun in it, on the side of a head. */
export function eye(side: number, at: Point, size: number, iris: string): Pelt[] {
  const [x, y, z] = at;
  return [
    { geometry: ball(size * 0.7, size, size, 7, 5), color: iris, x: side * x, y, z },
    {
      geometry: ball(size * 0.24, size * 0.3, size * 0.3, 4, 3),
      color: '#FFFFFF',
      x: side * (x + size * 0.58),
      y: y + size * 0.38,
      z: z - size * 0.3,
    },
  ];
}

/** Tones of a body lit from the sky: pale or dark below, as `belly` says, and full on top. */
export function belly(geometry: BufferGeometry, below: number): BufferGeometry {
  return shaded(geometry, (_: Vector3, { y }) => {
    const down = Math.min(Math.max(0.25 - y, 0) / 1.1, 1);
    return 1 + (below - 1) * down;
  });
}

/** One feather, seen from both sides: from its quill to its tip, so wide in the middle. */
export function feather(
  facets: Facets,
  quill: Point,
  tip: Point,
  wide: Point,
  above: Point,
  belly = 0.62,
): void {
  const at = (share: number, side: number): Point => [
    quill[0] + (tip[0] - quill[0]) * share + wide[0] * side,
    quill[1] + (tip[1] - quill[1]) * share + wide[1] * side,
    quill[2] + (tip[2] - quill[2]) * share + wide[2] * side,
  ];
  for (const way of [-1, 1]) {
    const behind: Point = [
      quill[0] + above[0] * way,
      quill[1] + above[1] * way,
      quill[2] + above[2] * way,
    ];
    facets.quad(at(0, -0.4), at(belly, -1), at(belly, 1), at(0, 0.4), behind);
    facets.triangle(at(belly, -1), tip, at(belly, 1), behind);
  }
}

/** Bakes the shapes of a part together, and tells the shader what covers each. */
export function pelts(parts: readonly Pelt[]): BufferGeometry {
  const covers: number[] = [];
  for (const { geometry, cover = COVER.skin, feathers = [1, 1] } of parts) {
    const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
    covers.push(...Array.from({ length: corners }, () => cover));
    const uvs = geometry.getAttribute('uv');
    for (let i = 0; i < uvs.count; i += 1)
      uvs.setXY(i, uvs.getX(i) * feathers[1], uvs.getY(i) * feathers[0]);
  }
  const geometry = mergeColoredParts(parts);
  geometry.setAttribute('cover', new Float32BufferAttribute(covers, 1));
  return geometry;
}
