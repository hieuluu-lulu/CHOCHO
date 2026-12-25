import { Vector3, type BufferGeometry } from 'three';
import { CELLS } from '../foliage/atlas';
import { addClump, type ClumpOptions } from '../foliage/clump';
import { Leaves } from '../foliage/Leaves';
import type { PropBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { loft, shaded, wrap } from './loft';
import type { Point } from './shapes';

/** What an old fig is like that has grown a coat of its own roots. */
export interface RootedTrunk {
  readonly color: string;
  /** Up to where it divides, and how thick it is on the ground, at its waist and up there. */
  readonly height: number;
  readonly foot: number;
  readonly waist: number;
  readonly top: number;
  /** How many roots have grown down along it, and how far they run out over the ground. */
  readonly strands: number;
  readonly reach: number;
  /** The ground it stands on. */
  readonly base?: number;
}

const TAU = Math.PI * 2;

/** The radius of the trunk itself, so high up. */
export function girthAt({ height, foot, waist, top }: RootedTrunk, y: number): number {
  const up = Math.min(Math.max(y / height, 0), 1);
  const flare = Math.max(1 - up / 0.55, 0) ** 2;
  const crown = Math.max((up - 0.6) / 0.4, 0) ** 2;
  return waist + (foot - waist) * flare + (top - waist) * crown;
}

/** A limb or a root along any line: `side` is level, and square to the plane that it bends in. */
export function limb(
  points: readonly Point[],
  girths: readonly number[],
  { side, sides = 7, times = 1 }: { side: Point; sides?: number; times?: number },
): BufferGeometry {
  const skin = loft(
    points.map((at, index) => {
      const girth = girths[index] ?? girths.at(-1) ?? 0.05;
      return { at, wide: girth, up: girth };
    }),
    { sides, up: side },
  );
  return wrap(skin, CELLS.bark, times);
}

/** Bright where it faces outwards, dark in the furrows, and green with moss near the ground. */
function weathered(geometry: BufferGeometry, base: number): BufferGeometry {
  return shaded(geometry, ({ x, y, z }, normal) => {
    const away = Math.max(Math.hypot(x, z), 1e-3);
    const out = Math.max((normal.x * x + normal.z * z) / away, normal.y * 0.9, 0);
    const tone = 0.56 + 0.66 * out;
    const moss =
      Math.max(1 - (y - base) / 1.5, 0) * (0.5 + 0.5 * Math.sin(x * 3.1 + z * 4.3)) * 0.4;
    return [tone * (1 - moss * 0.42), tone * (1 - moss * 0.08), tone * (1 - moss * 0.5)];
  });
}

/**
 * The trunk of an old đa or đề: a dark core, and over it the roots that have come down along it,
 * wound round each other, each running out over the ground at its foot.
 */
export function addRootedTrunk(prop: PropBuilder, tree: RootedTrunk, random: () => number): void {
  const { color, height, strands, reach, base = 0 } = tree;
  // Over the fork it closes among the limbs.
  const levels = [
    ...[-0.1, 0.12, 0.3, 0.55, 0.78, 0.95].map((up) => [up, girthAt(tree, up * height)] as const),
    ...[
      [1.08, tree.top * 0.8],
      [1.2, tree.top * 0.4],
      [1.26, 0.02],
    ].map(([up = 1, girth = 0]) => [up, girth] as const),
  ];
  const core = bough(
    levels.map(([up]): Point => [0, base + up * height, 0]),
    levels.map(([, girth]) => girth * 0.94),
    { sides: 16, times: 1 },
  );
  prop.sheet(
    shaded(core, () => 0.5),
    color,
  );
  // Thick ones side by side, and over them thinner ones that wind farther round.
  const thin = Math.round(strands * 0.7);
  for (let index = 0; index < strands + thin; index += 1) {
    const over = index >= strands;
    const start = ((index + (random() - 0.5) * 0.7) / (over ? thin : strands)) * TAU;
    const wind = (random() - 0.5) * (over ? 2.6 : 1.1);
    const wave = [random() * 7, 0.05 + random() * 0.1] as const;
    const climbs = height * (0.98 + random() * 0.24);
    const thick = (0.85 + random() * 0.7) * tree.waist * (over ? 0.085 : 0.21);
    const lift = over ? 1.13 : 0.93;
    const run = reach * (0.45 + random() * 0.75);
    const curl = (random() - 0.5) * 0.9;
    const foot = girthAt(tree, 0);
    const at = (angle: number, radius: number, y: number): Point => [
      Math.cos(angle) * radius,
      base + y,
      Math.sin(angle) * radius,
    ];
    const points: Point[] = [
      at(start + curl * 0.5, foot + run, -0.05),
      at(start + curl * 0.28, foot + run * 0.6, 0.02),
      at(start + curl * 0.08, foot + run * 0.24, 0.09),
      at(start, foot * (over ? 1.1 : 0.97), 0.3),
    ];
    const girths = [thick * 0.3, thick * 0.65, thick * 1.05, thick * 1.2];
    // At the top it runs out, thin, among the limbs.
    for (const [up, share, size] of [
      [0.22, 1, 1.1],
      [0.4, 1, 1.04],
      [0.6, 1, 0.98],
      [0.78, 0.98, 0.9],
      [0.92, 0.86, 0.66],
      [1.04, 0.7, 0.3],
    ] as const) {
      const y = climbs * up;
      const angle = start + wind * up + Math.sin(up * 7 + wave[0]) * wave[1];
      points.push(at(angle, girthAt(tree, y) * lift * share, y));
      girths.push(thick * size);
    }
    const side: Point = [-Math.sin(start), 0, Math.cos(start)];
    prop.sheet(
      weathered(limb(points, girths, { side, sides: over ? 5 : 7, times: 2 }), base),
      color,
    );
  }
}

/** Limbs that rise out of the fork and bend outwards; each is given as a line of points. */
export function addLimb(
  prop: PropBuilder,
  color: string,
  points: readonly Point[],
  girths: readonly number[],
): void {
  const [first, last] = [points[0] ?? [0, 0, 0], points.at(-1) ?? [1, 0, 0]];
  const [dx, dz] = [last[0] - first[0], last[2] - first[2]];
  const length = Math.max(Math.hypot(dx, dz), 1e-3);
  const skin = limb(points, girths, { side: [-dz / length, 0, dx / length], sides: 8, times: 2 });
  prop.sheet(
    shaded(skin, (_spot, normal) => 0.74 + 0.36 * Math.max(normal.y, 0)),
    color,
  );
}

/** Thin roots that hang in the air: two pictures of them across each other. */
export function addBeard(
  prop: PropBuilder,
  color: string,
  [x, y, z]: Point,
  { half, long, yaw }: { half: number; long: number; yaw: number },
): void {
  const beard = new Leaves();
  for (const turn of [yaw, yaw + 1.4]) {
    const right = new Vector3(Math.cos(turn) * half, 0, Math.sin(turn) * half);
    const up = new Vector3(0, long / 2, 0);
    const light = new Vector3(-Math.sin(turn) * 0.4, 0.8, Math.cos(turn) * 0.4).normalize();
    beard.card(CELLS.strands, new Vector3(0, -long / 2, 0), right, up, light, { shade: 1 });
  }
  prop.sheet(beard.build(), color, { x, y, z });
}

export interface Dome {
  /** Clumps of leaves, how far they reach out, and between which heights they are. */
  readonly clumps: number;
  readonly reach: number;
  readonly low: number;
  readonly high: number;
  /** The size of a clump down at the rim and up at the top. */
  readonly size: readonly [rim: number, top: number];
  /** From the shade at the rim to the light at the top. */
  readonly colors: readonly [string, string, string];
}

/** The crown of a broad old tree: a dome of clumps, each a little out of place. */
export function addDome(
  prop: PropBuilder,
  { clumps, reach, low, high, size, colors }: Dome,
  random: () => number,
  options: ClumpOptions,
): void {
  for (let index = 0; index < clumps; index += 1) {
    const up = ((index + 0.5) / clumps) ** 1.25;
    const angle = index * 2.39996 + random() * 0.5;
    const out = reach * Math.sqrt(1 - up ** 1.9) * (0.86 + random() * 0.2);
    const radius = (size[0] + (size[1] - size[0]) * up) * (0.88 + random() * 0.26);
    const tone = up + (random() - 0.5) * 0.3;
    const color = colors[tone < 0.24 ? 0 : tone < 0.6 ? 1 : 2];
    const at = {
      x: Math.cos(angle) * out,
      y: low + (high - low) * up + (random() - 0.5) * 0.5,
      z: Math.sin(angle) * out,
    };
    addClump(prop, color, radius, at, options);
  }
}
