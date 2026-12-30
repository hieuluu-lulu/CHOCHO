import { Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { PropBuilder, WorldBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { createFlower } from './hedges';
import type { Point } from './shapes';
import { seedAt } from './variation';
import type { WallFootprint } from './walls';

/** The hedge swells and sinks this often along its way. */
const STATION = 0.85;
/** Its dark inside, from the foot over the shoulder to the top: shares of its half-width and height. */
const HEART: readonly (readonly [out: number, up: number])[] = [
  [0.7, 0],
  [0.92, 0.3],
  [0.84, 0.68],
  [0.46, 0.88],
];
/** Bunches of leaves stand so far apart along it, in two rows on either face, and so on top. */
const BUNCH = { apart: 0.6, wide: 0.5, rows: [0.27, 0.68] } as const;
/** Shoots that have grown out since it was last clipped, and flowers on a face, per meter. */
const SHOOTS = 0.9;
const FLOWERS = 0.42;
/** So far from a broken end there is nothing left but twigs and leaves. */
const RAGGED = 0.3;
/** What it blocks as something one can see and climb, and up to where nobody gets over it. */
const BLOCKS = 1.25;
const TOPMOST = 2.7;

export interface OldHedgeOptions extends WallFootprint {
  readonly height: number;
  /**
   * The end that has been broken into, towards the smaller or the larger X or Z: there the hedge
   * sinks and gets thin.
   */
  readonly broken?: 1 | -1;
}

/**
 * Hàng chè tàu xen dâm bụt: an old hedge as high as a chest, clipped now and then by eye. It is
 * thick and lumpy, with shoots along the top and a few red flowers, and one looks over it, but
 * nobody jumps over.
 */
export function addOldHedge(
  world: WorldBuilder,
  { x, z, sizeX, sizeZ, height, broken }: OldHedgeOptions,
): void {
  const alongX = sizeX >= sizeZ;
  const [length, thickness] = alongX ? [sizeX, sizeZ] : [sizeZ, sizeX];
  const [end, half] = [length / 2, thickness / 2];
  const random = createRandom(seedAt(x, z, length, 9));
  const spot = (along: number, y: number, across: number): Point =>
    alongX ? [along, y, across] : [across, y, along];
  const phase = random() * 9;
  /** How much of its height and of its width it has at a spot. */
  const shapeAt = (along: number): readonly [tall: number, wide: number, aside: number] => {
    const near = broken ? Math.max(1 - (end - along * broken) / 1.1, 0) : 0;
    return [
      0.9 +
        Math.sin(along * 1.7 + phase) * 0.05 +
        Math.sin(along * 4.1 + phase * 2) * 0.05 -
        near * 0.2,
      0.9 + Math.sin(along * 2.3 + phase * 3) * 0.09 - near * 0.3,
      Math.sin(along * 0.9 + phase) * 0.05,
    ];
  };

  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, BLOCKS, sizeZ);
    prop.barrierBox(sizeX, TOPMOST - BLOCKS, sizeZ, { y: BLOCKS });
    addHeart(prop, { end, half, height, shapeAt, spot }, broken);
    addBunches(prop, random, { end, half, height, shapeAt, spot });

    const count = Math.round(length * FLOWERS);
    for (const face of [-1, 1])
      for (let index = 0; index < count; index += 1) {
        const along = -end + ((index + 0.15 + random() * 0.7) / count) * length;
        const [tall, wide, aside] = shapeAt(along);
        const up = 0.35 + random() * 0.5;
        const [fx, fy, fz] = spot(
          along,
          height * tall * up,
          aside * half + face * (half * wide * (up > 0.7 ? 0.95 : 1.02) + 0.03),
        );
        prop.shape(createFlower(alongX, face, random() * 2), PALETTE.hibiscus, {
          ...{ x: fx, y: fy, z: fz },
        });
      }
  });
}

interface Shape {
  readonly end: number;
  readonly half: number;
  readonly height: number;
  readonly shapeAt: (along: number) => readonly [tall: number, wide: number, aside: number];
  readonly spot: (along: number, y: number, across: number) => Point;
}

/** The dark inside, which closes the gaps between the leaves. */
function addHeart(
  prop: PropBuilder,
  { end, half, height, shapeAt, spot }: Shape,
  broken?: 1 | -1,
): void {
  const bays = Math.max(Math.round((end * 2) / STATION), 1);
  const outline = [
    ...HEART.map(([out, up]) => [-out, up]),
    ...HEART.map(([out, up]) => [out, up]).reverse(),
  ];
  const sections = Array.from({ length: bays + 1 }, (_, index): Point[] => {
    const share = (index / bays) * 2 - 1;
    // Where it is broken it ends sooner than its leaves do.
    const along = share * (end - (share * (broken ?? 0) === 1 ? RAGGED : 0.06));
    const [tall, wide, aside] = shapeAt(along);
    return outline.map(([out = 0, up = 0]) =>
      spot(along, up * tall * height, (out * wide + aside) * half),
    );
  });
  const heart = new Facets();
  sections.forEach((near, bay) => {
    const far = sections[bay + 1];
    if (!far) return;
    const inside = spot((-1 + ((bay + 0.5) / bays) * 2) * end, height * 0.35, 0);
    heart.band(near, far, inside, false);
    for (const face of [bay === 0 ? near : undefined, bay === bays - 1 ? far : undefined]) {
      const [corner, ...rest] = face ?? [];
      if (corner) heart.fan(corner, rest, inside, false);
    }
  });
  prop.shape(heart.build(), PALETTE.hedgeHeart);
}

/**
 * Its leaves, bunch by bunch, each turned a little its own way: two rows on either face, one over the
 * top and one round either end, and between them the shoots that nobody has clipped. What faces the
 * heart is left out, for nobody sees it.
 */
function addBunches(
  prop: PropBuilder,
  random: () => number,
  { end, half, height, shapeAt, spot }: Shape,
): void {
  const [leaves, shoots] = [new Leaves({ under: false }), new Leaves()];
  const jitter = (reach: number): number => (random() - 0.5) * 2 * reach;
  const right = new Vector3();
  const up = new Vector3();
  /** A bunch on a face that looks `out`, leaning back by `lean` and turned by `roll`. */
  const bunch = (at: Vector3, out: Vector3, wide: number, tall: number, shade: number): void => {
    const roll = jitter(0.3);
    up.set(jitter(0.12), 1, jitter(0.12)).addScaledVector(out, -out.y).normalize();
    right.crossVectors(out, up).normalize();
    up.crossVectors(right, out).normalize();
    const turned = right.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll));
    up.crossVectors(turned, out).normalize();
    const light = new Vector3(out.x * 0.8, 0.62 + out.y * 0.4, out.z * 0.8).normalize();
    leaves.card(
      CELLS.hedge,
      at,
      turned.multiplyScalar(wide),
      up.clone().multiplyScalar(tall),
      light,
      { shade: shade * (0.9 + random() * 0.25), warm: random() * 0.14 },
      { shade: shade * 0.72 },
    );
  };
  const count = Math.max(Math.round((end * 2) / BUNCH.apart), 1);
  const reach = Math.max(end - BUNCH.wide * 0.86, 0);
  const alongOf = (index: number): number =>
    Math.min(Math.max(-end + ((index + 0.5) / count) * end * 2 + jitter(0.14), -reach), reach);
  for (const face of [-1, 1])
    BUNCH.rows.forEach((row, level) => {
      for (let index = 0; index < count; index += 1) {
        const along = alongOf(index + (level === 0 ? 0 : 0.3));
        const [tall, wide, aside] = shapeAt(along);
        const across = aside * half + face * half * wide * (level === 0 ? 0.98 : 0.93);
        const at = new Vector3(...spot(along, height * tall * (row + jitter(0.03)), across));
        const out = new Vector3(
          ...spot(jitter(0.22), level === 0 ? -0.02 : 0.24, face),
        ).normalize();
        bunch(at, out, BUNCH.wide, height * tall * 0.33, level === 0 ? 1.12 : 1.42);
      }
    });
  for (let index = 0; index < count; index += 1) {
    const along = alongOf(index);
    const [tall, wide, aside] = shapeAt(along);
    const at = new Vector3(...spot(along, height * tall * 0.96, aside * half + jitter(0.05)));
    const [tiltAlong, tiltAcross] = [jitter(0.16), jitter(0.14)];
    const level = new Vector3(...spot(BUNCH.wide * 0.95, tiltAlong, 0));
    leaves.card(
      CELLS.hedge,
      at,
      level,
      upwards(level, spot(0, tiltAcross, half * wide)),
      new Vector3(0, 1, 0),
      { shade: 1.5 + random() * 0.3, warm: random() * 0.16 },
    );
  }
  for (const side of [-1, 1]) {
    const [tall, wide, aside] = shapeAt(side * end);
    const at = new Vector3(...spot(side * (end - 0.02), height * tall * 0.48, aside * half));
    bunch(
      at,
      new Vector3(...spot(side, 0.05, 0)).normalize(),
      half * wide,
      height * tall * 0.47,
      1.2,
    );
  }
  const grown = Math.round(end * 2 * SHOOTS);
  for (let index = 0; index < grown; index += 1) {
    const along = Math.min(Math.max(-end + (index + random()) / SHOOTS, -end + 0.2), end - 0.2);
    const [tall, , aside] = shapeAt(along);
    const [long, turn] = [0.1 + random() * 0.09, random() * Math.PI];
    shoots.card(
      CELLS.tea,
      new Vector3(...spot(along, height * tall * 0.97 + long * 0.7, aside * half + jitter(0.16))),
      new Vector3(Math.cos(turn) * long, jitter(0.03), Math.sin(turn) * long),
      new Vector3(jitter(0.05), long, jitter(0.05)),
      new Vector3(0, 1, 0),
      { shade: 1.6 + random() * 0.4, warm: 0.12 + random() * 0.14 },
    );
  }
  prop.sheet(leaves.build(), PALETTE.leafGreen);
  if (grown > 0) prop.sheet(shoots.build(), PALETTE.leafGreen);
}

/** The way that a card on top has to reach so that it is seen from above. */
function upwards(right: Vector3, across: Point): Vector3 {
  const up = new Vector3(...across);
  return up.clone().cross(right).y > 0 ? up : up.negate();
}
