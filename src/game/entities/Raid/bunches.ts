import { type BufferGeometry } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { createRandom } from '../../../utils/createRandom';
import { ellipsoid } from '../../../utils/ellipsoid';
import type { Vegetable } from '../../world/kit/gardenBed';
import { tube, type Point } from '../../world/kit/shapes';

const { cos, sin, PI } = Math;

const lump = (wide: number, high = wide, deep = wide, detail = 1): BufferGeometry =>
  ellipsoid(wide, high, deep, detail);

interface Leaf {
  readonly angle: number;
  readonly long: number;
  readonly wide: number;
  /** How steeply it stands, from lying to upright, in radians. */
  readonly lift: number;
  readonly color: string;
  /** How far out from the middle, and how high, it begins. */
  readonly from?: number;
  readonly y?: number;
}

/** A thick smooth leaf that grows out of the middle: broadest beyond its half, and a little bent. */
function leaf({ angle, long, wide, lift, color, from = 0.02, y = 0.02 }: Leaf): ColoredPart {
  const geometry = lump(long / 2, 0.016, wide / 2);
  const position = geometry.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const share = position.getX(index) / long + 0.5;
    // Narrow at the foot; the sides curl up, and the tip hangs.
    const side = position.getZ(index) * (0.45 + 0.75 * share);
    position.setZ(index, side);
    const curl = (side / wide) ** 2 * wide * 1.3;
    position.setY(index, position.getY(index) + curl - share ** 3 * long * 0.16);
  }
  geometry
    .translate(long / 2 + from, 0, 0)
    .rotateZ(lift)
    .rotateY(angle)
    .translate(0, y, 0);
  geometry.computeVertexNormals();
  return { geometry, color };
}

/** Leaves all round, so many of them, each ring higher and steeper than the one below. */
function rosette(
  rings: readonly (Omit<Leaf, 'angle'> & { readonly count: number })[],
  seed: number,
): ColoredPart[] {
  const random = createRandom(seed);
  return rings.flatMap(({ count, ...each }, ring) =>
    Array.from({ length: count }, (_, index) =>
      leaf({
        ...each,
        angle: (index / count) * PI * 2 + ring * 0.7 + (random() - 0.5) * 0.24,
        long: each.long * (0.92 + random() * 0.18),
      }),
    ),
  );
}

/** Stalks tied together in the middle, with leaves along the upper half: a bunch from the market. */
function bunch(
  stalks: number,
  tall: number,
  { stem, leaf: green, light }: Record<'stem' | 'leaf' | 'light', string>,
  size: number,
): ColoredPart[] {
  const random = createRandom(stalks * 7 + 3);
  const parts: ColoredPart[] = [];
  for (let index = 0; index < stalks; index += 1) {
    const angle = (index / stalks) * PI * 2 + random() * 0.4;
    const out = 0.05 + random() * 0.05;
    const top: Point = [
      cos(angle) * out * 2.1,
      tall * (0.86 + random() * 0.2),
      sin(angle) * out * 2.1,
    ];
    const foot: Point = [cos(angle) * 0.045, 0, sin(angle) * 0.045];
    parts.push({ geometry: tube(foot, top, 0.014, 5), color: stem });
    for (const share of [0.62, 0.84, 1]) {
      const at = leaf({
        angle: angle + (random() - 0.5) * 2.2,
        long: size * (0.85 + random() * 0.3),
        wide: size * 0.42,
        lift: 0.7 + random() * 0.4,
        color: share === 0.84 ? light : green,
        from: 0,
        y: 0,
      });
      parts.push({
        ...at,
        ...{ x: top[0] * share, y: top[1] * share, z: top[2] * share },
      });
    }
  }
  parts.push({ geometry: lump(0.075, 0.022, 0.075), color: '#E3C27A', y: tall * 0.3 });
  return parts;
}

const SHAPES: Readonly<Record<Vegetable, () => ColoredPart[]>> = {
  cabbage: () => [
    ...rosette(
      [
        { count: 6, long: 0.25, wide: 0.2, lift: 0.32, color: '#5F9A5C' },
        { count: 5, long: 0.21, wide: 0.19, lift: 0.95, color: '#86B96C', y: 0.03 },
      ],
      3,
    ),
    { geometry: lump(0.15, 0.135, 0.15, 2), color: '#CBE3A2', y: 0.15 },
  ],
  lettuce: () =>
    rosette(
      [
        { count: 7, long: 0.25, wide: 0.17, lift: 0.3, color: '#6FB342' },
        { count: 6, long: 0.21, wide: 0.15, lift: 0.85, color: '#93CC55', y: 0.03 },
        { count: 4, long: 0.16, wide: 0.11, lift: 1.25, color: '#C6E67F', y: 0.05 },
      ],
      5,
    ),
  'red-lettuce': () =>
    rosette(
      [
        { count: 7, long: 0.25, wide: 0.17, lift: 0.3, color: '#8E3350' },
        { count: 6, long: 0.21, wide: 0.15, lift: 0.85, color: '#A94A5C', y: 0.03 },
        { count: 4, long: 0.16, wide: 0.11, lift: 1.25, color: '#A9C866', y: 0.05 },
      ],
      7,
    ),
  onion: () => {
    const random = createRandom(11);
    return Array.from({ length: 9 }, (_, index) => {
      const angle = (index / 9) * PI * 2;
      const out = 0.03 + random() * 0.03;
      const top: Point = [cos(angle) * out * 3.6, 0.38 + random() * 0.1, sin(angle) * out * 3.6];
      const middle: Point = [cos(angle) * out, 0.1, sin(angle) * out];
      return [
        {
          geometry: lump(0.028, 0.036, 0.028),
          color: '#F7F3E4',
          x: middle[0],
          y: 0.03,
          z: middle[2],
        },
        { geometry: tube([middle[0], 0.04, middle[2]], middle, 0.017, 5), color: '#EDF2D2' },
        { geometry: tube(middle, top, 0.014, 5), color: index % 2 === 0 ? '#58A347' : '#74B955' },
      ];
    }).flat();
  },
  mustard: () => [
    ...bunch(6, 0.36, { stem: '#A9CE74', leaf: '#6AA83F', light: '#8CC152' }, 0.17),
    ...[0, 1, 2, 3, 4].map((index) => ({
      geometry: lump(0.034),
      color: '#F6CF31',
      x: cos(index * 1.26) * 0.1,
      y: 0.45 + (index % 2) * 0.03,
      z: sin(index * 1.26) * 0.1,
    })),
  ],
  'morning-glory': () =>
    bunch(8, 0.36, { stem: '#8DBB62', leaf: '#4F9440', light: '#6FB04C' }, 0.18),
  pumpkin: () => [
    ...Array.from({ length: 8 }, (_, index) => ({
      geometry: lump(0.09, 0.12, 0.075),
      color: index % 2 === 0 ? '#E8892B' : '#F09A3A',
      x: cos((index / 8) * PI * 2) * 0.085,
      y: 0.12,
      z: sin((index / 8) * PI * 2) * 0.085,
    })),
    { geometry: tube([0, 0.2, 0], [0.03, 0.29, 0.02], 0.018, 5), color: '#6F8A3C' },
  ],
  tomato: () => [
    ...[
      [-0.09, 0.075, 0.03],
      [0.085, 0.07, 0.05],
      [0.01, 0.075, -0.09],
      [0.0, 0.17, 0.01],
    ].map(([x = 0, y = 0, z = 0], index) => ({
      geometry: lump(0.082, 0.074, 0.082, 2),
      color: index === 1 ? '#EA5A2C' : '#DD3B27',
      ...{ x, y, z },
    })),
    ...rosette([{ count: 5, long: 0.1, wide: 0.05, lift: 0.1, color: '#5B9A3E', y: 0.24 }], 13),
  ],
};

/** One armful of a vegetable, about a third of a meter high, standing on the ground. */
export const createBunch = (crop: Vegetable): BufferGeometry => mergeColoredParts(SHAPES[crop]());
