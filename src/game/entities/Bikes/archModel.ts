import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { Facets } from '../../world/kit/facets';
import { tube, type Point } from '../../world/kit/shapes';

/** Half as wide as the arch is, and as high as its middle. */
export const ARCH = { half: 2.8, height: 3.5 } as const;
/** The cloth with the letters, below the bow and well over everybody's head. */
export const BANNER = { width: 3.1, height: 0.52, y: 2.62 } as const;
/** So far below the outer bow runs the inner one, and so far apart are the rungs between them. */
const INNER = 0.26;
const RUNGS = 15;
const BUNTING = [
  PALETTE.plasticRed,
  PALETTE.gold,
  '#3E6FB5',
  PALETTE.leafLight,
  '#FFF6E4',
] as const;
/**
 * From the shoulders of the arch lines of pennants run to a pole at either side of the road; the
 * one beside the podium passes behind it, over the heads of whoever stands there.
 */
const LINES = {
  from: 2.55,
  reach: 5.6,
  pole: 2.3,
  sag: 0.42,
  back: { aside: 2.75, pole: 2.75 },
} as const;

/** Half of the bow, from the ground to its middle; the other half is its mirror image. */
const OUTLINE: readonly Point[] = [
  [-ARCH.half, 0, 0],
  [-ARCH.half - 0.04, 1.1, 0],
  [-ARCH.half + 0.1, 2.15, 0],
  [-ARCH.half + 0.75, 2.98, 0],
  [-1.05, 3.38, 0],
  [0, ARCH.height, 0],
];

function bow(inset: number): CatmullRomCurve3 {
  const half = OUTLINE.map(([x, y]) => {
    // Towards the middle of the road, as far down as it is up there.
    const steep = 1 - y / ARCH.height;
    const down = Math.sqrt(Math.max(1 - steep * steep, 0));
    return new Vector3(x + inset * steep, Math.max(y - inset * down, 0), 0);
  });
  const other = half
    .slice(0, -1)
    .reverse()
    .map(({ x, y }) => new Vector3(-x, y, 0));
  return new CatmullRomCurve3([...half, ...other]);
}

/**
 * Cổng chào lá dừa: two bows of bamboo with rungs between them, dressed in coconut leaves and paper
 * flowers. It spans the road along X, and its middle is at the origin.
 */
export function createArch(): BufferGeometry {
  const random = createRandom(2714);
  const [outer, inner] = [bow(0), bow(INNER)];
  const parts: ColoredPart[] = [
    { geometry: new TubeGeometry(outer, 56, 0.05, 7), color: PALETTE.bambooOld },
    { geometry: new TubeGeometry(inner, 56, 0.036, 6), color: PALETTE.bamboo },
  ];
  const [a, b, along] = [new Vector3(), new Vector3(), new Vector3()];
  for (let rung = 1; rung < RUNGS; rung += 1) {
    const at = rung / RUNGS;
    outer.getPointAt(at, a);
    inner.getPointAt(at, b);
    parts.push({ geometry: tube([a.x, a.y, 0], [b.x, b.y, 0], 0.018, 5), color: PALETTE.bamboo });
  }
  const leaves = [new Facets(), new Facets()] as const;
  const count = 92;
  for (let leaf = 0; leaf < count; leaf += 1) {
    const at = 0.035 + (leaf / (count - 1)) * 0.93;
    outer.getPointAt(at, a);
    outer.getTangentAt(at, along);
    // Split leaves stand off to both sides of the bow, and bend towards its top.
    const up = at < 0.5 ? 1 : -1;
    const front = leaf % 2 === 0 ? 1 : -1;
    const length = 0.36 + random() * 0.18;
    const [dx, dy] = [along.x * up, along.y * up];
    const [outX, outY] = [-dy * up, dx * up];
    const tip: Point = [
      a.x + outX * length * 0.72 + dx * length * 0.62,
      a.y + outY * length * 0.72 + dy * length * 0.62,
      front * (0.12 + random() * 0.16),
    ];
    const base = (by: number): Point => [a.x + dx * by, a.y + dy * by, front * 0.045];
    const middle: Point = [
      (a.x + tip[0]) / 2 + outX * 0.05,
      (a.y + tip[1]) / 2 + outY * 0.05,
      front * 0.13,
    ];
    const set = leaves[leaf % 3 === 0 ? 1 : 0];
    for (const behind of [-1, 1]) {
      const inside: Point = [middle[0], middle[1], behind * 4];
      set.triangle(base(-0.05), base(0.05), middle, inside);
      set.triangle(base(0.05), middle, tip, inside);
      set.triangle(base(-0.05), middle, tip, inside);
    }
  }
  parts.push(
    { geometry: leaves[0].build(), color: PALETTE.palmLeaf },
    { geometry: leaves[1].build(), color: PALETTE.leafLight },
  );
  for (let flower = 0; flower < 12; flower += 1) {
    outer.getPointAt(0.07 + (flower / 11) * 0.86, a);
    const color = flower % 2 === 0 ? PALETTE.plasticRed : PALETTE.gold;
    for (const side of [-1, 1]) parts.push(...paperFlower(a.x, a.y, side * 0.09, color));
  }
  // Each foot is tied to a peg, and stands in a heap of stones.
  for (const side of [-1, 1])
    for (let stone = 0; stone < 5; stone += 1) {
      const turn = (stone / 5) * Math.PI * 2;
      parts.push({
        geometry: new SphereGeometry(0.085 + random() * 0.04, 7, 5).scale(1.2, 0.75, 1),
        color: stone % 2 === 0 ? PALETTE.stone : PALETTE.pebble,
        x: side * ARCH.half + Math.cos(turn) * 0.14,
        y: 0.05,
        z: Math.sin(turn) * 0.14,
      });
    }
  parts.push(...pennantLines());
  return mergeColoredParts(parts);
}

/** Folded out of paper: a ring of petals round a yellow heart. */
function paperFlower(x: number, y: number, z: number, color: string): ColoredPart[] {
  const petals = Array.from({ length: 6 }, (_, index): ColoredPart => {
    const turn = (index / 6) * Math.PI * 2;
    return {
      geometry: new SphereGeometry(0.036, 6, 5).scale(1, 1, 0.55),
      color,
      x: x + Math.cos(turn) * 0.05,
      y: y + Math.sin(turn) * 0.05,
      z,
    };
  });
  return [
    ...petals,
    {
      geometry: new SphereGeometry(0.03, 6, 5),
      color: '#FFF1C4',
      x,
      y,
      z: z + Math.sign(z) * 0.02,
    },
  ];
}

/** Four lines of pennants, each to a pole on the grass; they sag as lines do. */
function pennantLines(): ColoredPart[] {
  const parts: ColoredPart[] = [];
  const cloth = BUNTING.map(() => new Facets());
  for (const side of [-1, 1])
    for (const way of [-1, 1]) {
      const behind = side > 0 && way < 0;
      const pole = behind ? LINES.back.pole : LINES.pole;
      const x0 = side * (ARCH.half - 0.02);
      const x1 = side * (ARCH.half + (behind ? LINES.back.aside : 0.15));
      const at = (share: number): Point => [
        x0 + (x1 - x0) * share,
        LINES.from + (pole - 0.08 - LINES.from) * share - Math.sin(share * Math.PI) * LINES.sag,
        way * LINES.reach * share,
      ];
      const count = 13;
      for (let index = 0; index < count; index += 1) {
        const [from, to] = [at(index / count), at((index + 1) / count)];
        parts.push({ geometry: tube(from, to, 0.008, 3), color: PALETTE.wallWhite });
        const middle: Point = [
          (from[0] + to[0]) / 2,
          (from[1] + to[1]) / 2 - 0.27,
          (from[2] + to[2]) / 2,
        ];
        const set = cloth[index % cloth.length];
        for (const inside of [-9, 9])
          set?.triangle(
            [from[0], from[1], from[2] + (to[2] - from[2]) * 0.12],
            [to[0], to[1], to[2] - (to[2] - from[2]) * 0.12],
            middle,
            [inside * 3, middle[1], middle[2]],
          );
      }
      parts.push(...bambooPole(x1, way * LINES.reach, pole));
    }
  cloth.forEach((set, index) => {
    parts.push({ geometry: set.build(), color: BUNTING[index] ?? BUNTING[0] });
  });
  return parts;
}

/** A pole with its knots, stuck into the ground. */
export function bambooPole(x: number, z: number, height: number): ColoredPart[] {
  return [
    {
      geometry: new CylinderGeometry(0.02, 0.034, height, 7),
      color: PALETTE.bambooOld,
      ...{ x, y: height / 2, z },
    },
    ...[0.26, 0.52, 0.78].map((share): ColoredPart => ({
      geometry: new TorusGeometry(0.031 - share * 0.008, 0.007, 4, 8).rotateX(Math.PI / 2),
      color: PALETTE.strawShade,
      ...{ x, y: height * share, z },
    })),
  ];
}

/** Two squares of chalk behind each other, all the way across the road along X. */
export function createLine(width: number): BufferGeometry {
  const size = 0.24;
  const count = Math.round(width / size);
  const positions: number[] = [];
  const colors: number[] = [];
  for (let row = 0; row < 2; row += 1)
    for (let index = 0; index < count; index += 1) {
      const [x, z] = [index * size - width / 2, row * size - size];
      const tone = (index + row) % 2 === 0 ? 1 : 0.16;
      for (const [dx, dz] of [
        [0, 0],
        [0, 1],
        [1, 1],
        [0, 0],
        [1, 1],
        [1, 0],
      ] as const) {
        positions.push(x + dx * size, 0, z + dz * size);
        colors.push(tone, tone, tone * 0.97);
      }
    }
  const line = new BufferGeometry();
  line.setAttribute('position', new Float32BufferAttribute(positions, 3));
  line.setAttribute('color', new Float32BufferAttribute(colors, 3));
  line.computeVertexNormals();
  return line;
}

/** The board with the best times: two posts, a frame, and a little roof of thatch. */
export const SCORES = { width: 1.5, height: 0.96, bottom: 0.72 } as const;

export function createScoreboard(): BufferGeometry {
  const { width, height, bottom } = SCORES;
  const parts: ColoredPart[] = [
    {
      geometry: new RoundedBoxGeometry(width, height, 0.05, 2, 0.015),
      color: PALETTE.wood,
      y: bottom + height / 2,
    },
  ];
  for (const side of [-1, 1]) {
    parts.push(...bambooPole((side * (width + 0.12)) / 2, 0, bottom + height + 0.2), {
      geometry: new RoundedBoxGeometry(width + 0.14, 0.055, 0.075, 2, 0.02),
      color: PALETTE.woodDark,
      y: side === 1 ? bottom + height : bottom,
    });
  }
  const [eaves, ridge] = [bottom + height + 0.08, bottom + height + 0.36];
  const straw = [new Facets(), new Facets()] as const;
  const bundles = 11;
  const reach = width / 2 + 0.2;
  for (const side of [-1, 1])
    for (let index = 0; index < bundles; index += 1) {
      const from = -reach + (index / bundles) * reach * 2;
      const to = from + (reach * 2) / bundles + 0.02;
      const drop = (index % 3) * 0.02;
      const inside: Point = [(from + to) / 2, eaves - 0.3, 0];
      straw[index % 2 === 0 ? 0 : 1].quad(
        [from, ridge, 0],
        [to, ridge, 0],
        [to + 0.01, eaves - drop, side * 0.31],
        [from - 0.01, eaves - drop - 0.012, side * 0.31],
        inside,
      );
    }
  parts.push(
    { geometry: straw[0].build(), color: PALETTE.thatch },
    { geometry: straw[1].build(), color: PALETTE.straw },
    {
      geometry: tube([-reach, ridge + 0.01, 0], [reach, ridge + 0.01, 0], 0.035, 6),
      color: PALETTE.strawShade,
    },
  );
  return mergeColoredParts(parts);
}
