import { IcosahedronGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { addClump } from '../foliage/clump';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { tube, turned, type Point } from './shapes';

const { cos, sin, PI } = Math;

export type NewYearPlant = 'apricot' | 'peach' | 'kumquat' | 'marigold';

const BARK = '#6B4A35';
const RED = '#D3262B';
const GLAZE = '#2F5D8C';

/** A big glazed pot with a pale rim; and what everybody ties round it for Tết: a red ribbon. */
function addPot(prop: PropBuilder, radius: number, height: number, color: string): void {
  const wide = (share: number): number => radius * share;
  const pot = turned(
    [
      [0, 0],
      [wide(0.62), 0],
      [wide(0.66), height * 0.06],
      [wide(0.94), height * 0.48],
      [wide(0.98), height * 0.7],
      [wide(0.86), height * 0.88],
      [wide(1.02), height * 0.93],
      [wide(1.02), height],
      [wide(0.86), height],
      [wide(0.8), height * 0.9],
    ],
    16,
  );
  prop.shape(pot, color);
  prop.shape(
    turned(
      [
        [wide(0.885), height * 0.84],
        [wide(1.035), height * 0.925],
        [wide(1.035), height * 1.005],
      ],
      16,
    ),
    '#E9E0CB',
  );
  const band = turned(
    [
      [wide(0.985), height * 0.52],
      [wide(1.02), height * 0.6],
      [wide(0.985), height * 0.68],
    ],
    16,
  );
  prop.shape(band, RED);
  prop.cylinder(PALETTE.soil, wide(0.84), 0.02, { y: height * 0.9 });
}

/** A little red envelope that hangs from a twig, with its gold seal. */
function hangEnvelope(prop: PropBuilder, [x, y, z]: Point, yaw: number): void {
  prop.shape(tube([x, y, z], [x, y - 0.06, z], 0.004, 3), PALETTE.gold);
  prop.box(RED, 0.075, 0.12, 0.008, { x, y: y - 0.18, z, yaw });
  prop.box(PALETTE.gold, 0.032, 0.032, 0.014, { x, y: y - 0.13, z, yaw });
}

/**
 * Cây mai, or cây đào: an old gnarled trunk in a pot, its thin limbs full of flowers and still
 * without leaves, for these were plucked off a month ago so that it would bloom in time.
 */
function addBlossomTree(prop: PropBuilder, color: string, seed: number): void {
  const random = createRandom(seed);
  const pot = 0.42;
  addPot(prop, 0.36, pot, GLAZE);
  const lean = random() * PI * 2;
  const bend = (y: number, out: number, turn: number): Point => [
    cos(lean + turn) * out,
    y,
    sin(lean + turn) * out,
  ];
  const trunk: Point[] = [
    bend(pot - 0.08, 0, 0),
    bend(pot + 0.24, 0.1, 0.4),
    bend(pot + 0.55, 0.07, 2.9),
    bend(pot + 0.95, 0.1, 5),
    bend(pot + 1.4, 0.03, 1.2),
  ];
  prop.sheet(bough(trunk, [0.085, 0.062, 0.052, 0.034, 0.012], { sides: 7 }), BARK);
  const flowers = new Leaves();
  const bloom = (at: Vector3, size: number): void => {
    for (let index = 0; index < 5; index += 1) {
      const out = new Vector3(random() - 0.5, random() * 0.9 - 0.2, random() - 0.5).normalize();
      const right = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
        .cross(out)
        .normalize();
      const up = new Vector3().crossVectors(out, right).multiplyScalar(size);
      const spot = at.clone().addScaledVector(out, size * 0.55);
      const light = out
        .clone()
        .setY(out.y + 0.7)
        .normalize();
      const tint = { shade: 0.98 + random() * 0.3, warm: random() * 0.1 };
      flowers.card(CELLS.blossom, spot, right.multiplyScalar(size), up, light, tint);
    }
  };
  const limbs = 9;
  for (let index = 0; index < limbs; index += 1) {
    const share = index / (limbs - 1);
    const from = trunk[1 + Math.floor(share * 2.6)] ?? trunk[0] ?? [0, pot, 0];
    const angle = lean + index * 2.4 + random() * 0.5;
    const long = 0.66 - share * 0.32 + random() * 0.12;
    const rise = 0.24 + share * 0.34 + random() * 0.12;
    const at = (along: number, up: number): Point => [
      from[0] + cos(angle + along * 0.35) * long * along,
      from[1] + 0.05 + rise * up,
      from[2] + sin(angle + along * 0.35) * long * along,
    ];
    const line = [from, at(0.45, 0.32), at(0.78, 0.7), at(1, 1.15)] as const;
    prop.sheet(bough(line, [0.028, 0.02, 0.013, 0.005], { sides: 5 }), BARK);
    for (const [spot, size] of [
      [line[1], 0.1],
      [line[2], 0.13],
      [line[3], 0.14],
    ] as const)
      bloom(new Vector3(...spot), size + random() * 0.03);
    if (index % 3 === 1) hangEnvelope(prop, line[2], angle);
  }
  bloom(new Vector3(...(trunk[4] ?? [0, 1.8, 0])), 0.15);
  prop.sheet(flowers.build(), color);
}

/** Cây quất: a cone of dark leaves, hung all over with small oranges, for as many good things. */
function addKumquat(prop: PropBuilder, seed: number): void {
  const random = createRandom(seed);
  const pot = 0.4;
  addPot(prop, 0.34, pot, '#8C3B2A');
  prop.shape(tube([0, pot - 0.06, 0], [0, pot + 0.3, 0], 0.03, 6), BARK);
  const tiers = [
    [0.5, 0.38],
    [0.78, 0.31],
    [1.04, 0.22],
    [1.24, 0.13],
  ] as const;
  for (const [index, [y, radius]] of tiers.entries()) {
    addClump(prop, index % 2 === 0 ? '#2F6B33' : '#3C7D3A', radius, { y });
    const count = Math.round(radius * 34);
    for (let each = 0; each < count; each += 1) {
      const angle = (each / count) * PI * 2 + index;
      const high = (random() - 0.45) * radius * 1.1;
      const out = Math.sqrt(Math.max(radius ** 2 - high ** 2, 0.004)) * 1.02;
      const fruit = new IcosahedronGeometry(0.034 + random() * 0.01, 1);
      prop.shape(fruit, random() < 0.3 ? '#F7A928' : '#F28A1C', {
        ...{ x: cos(angle) * out, y: y + high, z: sin(angle) * out },
      });
    }
  }
  prop.shape(tube([0, 1.32, 0], [0, 1.44, 0], 0.006, 3), RED);
  prop.box(RED, 0.1, 0.1, 0.02, { y: 1.42, yaw: PI / 4 });
}

/** Vạn thọ: a woven basket full of marigolds, round as pompons. */
function addMarigolds(prop: PropBuilder, seed: number): void {
  const random = createRandom(seed);
  const basket = turned(
    [
      [0, 0],
      [0.15, 0],
      [0.2, 0.2],
      [0.225, 0.24],
      [0.2, 0.24],
      [0.17, 0.16],
    ],
    14,
  );
  prop.shape(basket, PALETTE.straw);
  addClump(prop, '#4F8A3A', 0.21, { y: 0.32 });
  const colors = seed % 2 === 0 ? ['#F8C02C', '#F2A41F'] : ['#F1861F', '#F5A02A'];
  for (let index = 0; index < 11; index += 1) {
    const ring = index === 0 ? 0 : index < 5 ? 0.11 : 0.2;
    const angle = index * 1.47 + random() * 0.3;
    const size = 0.056 + random() * 0.018;
    const head = new IcosahedronGeometry(size, 1).scale(1, 0.72, 1);
    prop.shape(head, colors[index % 2] ?? '#F8C02C', {
      ...{ x: cos(angle) * ring, y: 0.53 - ring * 0.62 + random() * 0.03, z: sin(angle) * ring },
    });
  }
}

const ROOM: Readonly<Record<NewYearPlant, readonly [radius: number, height: number]>> = {
  apricot: [0.36, 1.1],
  peach: [0.36, 1.1],
  kumquat: [0.36, 1.2],
  marigold: [0.22, 0.46],
};

/** What blooms and bears fruit for Tết, in its pot. */
export function addNewYearPlant(
  world: WorldBuilder,
  { kind, seed, ...origin }: Offset & { readonly kind: NewYearPlant; readonly seed: number },
): void {
  world.place(origin, (prop) => {
    prop.solidCylinder(...ROOM[kind]);
    if (kind === 'kumquat') addKumquat(prop, seed);
    else if (kind === 'marigold') addMarigolds(prop, seed);
    else addBlossomTree(prop, kind === 'apricot' ? '#FFD21E' : '#F58FB0', seed);
  });
}
