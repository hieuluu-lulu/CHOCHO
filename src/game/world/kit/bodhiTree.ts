import { CircleGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { addClump } from '../foliage/clump';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addDome, addLimb, addRootedTrunk, girthAt, type RootedTrunk } from './rootedTrunk';
import { turned, type Point } from './shapes';
import { seedAt } from './variation';

const BARK = '#BFA98D';
const LEAVES = ['#5C8A3C', '#7DA648', '#9DBE5C'] as const;
/** New leaves come out the colour of copper. */
const YOUNG = '#C48A5A';
const PAINT = '#E9BE55';
const [RED, WHITE] = ['#C8402F', '#F8F2E2'];

/** The round bed it grows in: its rim is a seat. */
export const BODHI_BED = { radius: 1.95, height: 0.5 } as const;
const RIM = 0.32;
const TRUNK: RootedTrunk = {
  color: BARK,
  height: 3.3,
  foot: 0.86,
  waist: 0.56,
  top: 0.66,
  strands: 14,
  reach: 0.5,
  base: BODHI_BED.height - 0.04,
};
export const BODHI_CROWN = { reach: 5, low: 5.7, high: 11.2, underside: 4.4 } as const;

const LIMBS: readonly (readonly [end: Point, girth: number])[] = [
  [[3.5, 6.9, 0.8], 0.27],
  [[1.2, 7.9, 2.9], 0.26],
  [[-2.4, 7, 2.3], 0.28],
  [[-3.2, 7.4, -1.1], 0.24],
  [[-0.6, 7, -3.4], 0.27],
  [[2.3, 7.7, -2.3], 0.24],
  [[0.2, 9.8, 0.1], 0.3],
];

/**
 * Cây bồ đề, the tree under which the Buddha sat: every leaf is a heart with a long thin tip that
 * trembles in the least wind. It stands in a round bed, painted with a wreath of lotus petals, and
 * wears a sash of yellow satin.
 */
export function addBodhiTree(world: WorldBuilder, origin: Offset): void {
  const random = createRandom(seedAt(origin.x ?? 0, origin.z ?? 0, 29));
  world.place(origin, (prop) => {
    const { reach, low, high, underside } = BODHI_CROWN;
    prop.solidCylinder(BODHI_BED.radius, BODHI_BED.height);
    prop.solidCylinder(0.8, underside);
    // One sits on the rim, and nobody treads on the flowers.
    const bed = (BODHI_BED.radius - RIM) * 1.62;
    prop.barrierBox(bed, 2, bed, { y: BODHI_BED.height });
    prop.solidCylinder(reach * 0.94, high - underside, { y: underside });
    addBed(prop, random);
    addRootedTrunk(prop, TRUNK, random);
    addSash(prop);
    const fork = (TRUNK.base ?? 0) + TRUNK.height;
    for (const [end, girth] of LIMBS) {
      const [x, y, z] = end;
      addLimb(
        prop,
        BARK,
        [
          [x * 0.05, fork - 0.7, z * 0.05],
          [x * 0.18, fork + (y - fork) * 0.32, z * 0.18],
          [x * 0.48, fork + (y - fork) * 0.7, z * 0.48],
          end,
        ],
        [girth, girth * 0.82, girth * 0.52, girth * 0.16],
      );
      addLimb(
        prop,
        BARK,
        [
          [x * 0.42, fork + (y - fork) * 0.62, z * 0.42],
          [x * 0.62 - z * 0.2, fork + (y - fork) * 0.66, z * 0.62 + x * 0.2],
          [x * 0.92 - z * 0.42, fork + (y - fork) * 0.72, z * 0.92 + x * 0.42],
        ],
        [girth * 0.42, girth * 0.3, girth * 0.1],
      );
    }
    const options = { cell: CELLS.hearts, flat: 0.92, floor: underside, light: 1.08 };
    addDome(
      prop,
      { clumps: 32, reach: reach - 1, low, high: high - 1, size: [1.5, 1.45], colors: LEAVES },
      random,
      options,
    );
    for (const [x, y, z] of [
      [3.9, 7.4, -1.6],
      [-3.4, 8, 1.9],
      [0.8, 10.6, 1.2],
      [-1.4, 7.6, -3.9],
    ] as const)
      addClump(prop, YOUNG, 0.62, { x, y, z }, { ...options, bunches: 9, light: 1.2 });
  });
}

/** A low round wall, yellow as every wall of the pagoda, with flowers in the earth behind it. */
function addBed(prop: PropBuilder, random: () => number): void {
  const { radius, height } = BODHI_BED;
  prop.shape(
    turned(
      [
        [radius + 0.02, 0],
        [radius + 0.02, 0.07],
        [radius - 0.05, 0.1],
        [radius - 0.06, height - 0.13],
        [radius + 0.02, height - 0.08],
        [radius + 0.02, height - 0.01],
        [radius - 0.02, height],
        [radius - RIM, height],
        [radius - RIM - 0.01, height - 0.1],
      ],
      40,
    ),
    PAINT,
  );
  prop.cylinder(PALETTE.soil, radius - RIM, 0.02, { y: height - 0.08, sides: 24 });
  const petals = 34;
  for (let index = 0; index < petals; index += 1) {
    const angle = (index / petals) * Math.PI * 2;
    const petal = new CircleGeometry(0.115, 4).scale(1.32, 1.1, 1);
    prop.shape(petal, index % 2 === 0 ? RED : WHITE, {
      x: Math.sin(angle) * (radius - 0.045),
      y: 0.235,
      z: Math.cos(angle) * (radius - 0.045),
      yaw: angle,
    });
  }
  for (let index = 0; index < 20; index += 1) {
    const angle = index * 2.4 + random() * 0.3;
    const out = 1.12 + random() * 0.36;
    const at = { x: Math.cos(angle) * out, y: height + 0.02, z: Math.sin(angle) * out };
    addClump(prop, LEAVES[index % 2] ?? LEAVES[0], 0.2, at, { bunches: 6, flat: 0.7 });
    if (index % 2 === 0)
      addClump(
        prop,
        index % 4 === 0 ? '#F2C230' : '#EFA7C0',
        0.13,
        { ...at, y: height + 0.13 },
        { cell: CELLS.blossom, bunches: 5, flat: 0.5, light: 1.3 },
      );
  }
}

/** A sash of yellow satin round the trunk, its ends hanging down in front. */
function addSash(prop: PropBuilder): void {
  const [at, wide] = [1.55, 0.26];
  const around = (y: number): number => girthAt(TRUNK, y) + 0.17;
  const base = TRUNK.base ?? 0;
  prop.shape(
    turned(
      [
        [around(at) - 0.03, base + at],
        [around(at) + 0.02, base + at + wide * 0.2],
        [around(at) - 0.005, base + at + wide * 0.45],
        [around(at) + 0.02, base + at + wide * 0.75],
        [around(at) - 0.03, base + at + wide],
      ],
      22,
    ),
    '#F2C230',
  );
  const front = -around(at) - 0.03;
  for (const [x, long, lean] of [
    [-0.07, 0.62, 0.1],
    [0.08, 0.5, -0.12],
  ] as const) {
    prop.box('#E9B21F', 0.13, long, 0.02, { x, y: base + at + 0.12 - long, z: front, yaw: lean });
  }
  prop.box('#F7D257', 0.2, 0.16, 0.08, { y: base + at + 0.05, z: front });
}
