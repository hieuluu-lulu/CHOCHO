import { Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder, WorldBuilder } from '../WorldBuilder';
import { addUndergrowth } from './bambooUndergrowth';
import { wrap } from './loft';
import { tube, type Point } from './shapes';
import { seedAt } from './variation';
import type { WallFootprint } from './walls';

/** A spot or a direction on the ground. */
type Flat = readonly [x: number, z: number];

const CULM_RADIUS = 0.055;
const TIP_RADIUS = 0.02;
/** Steepest lean of a culm's lower part: about 12 degrees. */
const LEAN = 0.21;
const CLUMP_RADIUS = 0.5;
/** Bamboo blocks the way up to here; its leaves are higher still. */
const SOLID_HEIGHT = 6;
/** Below this height a body or the camera can touch what sticks out of a solid… */
const REACH = 2.2;
/** …so a culm leaves its solid by no more than this, less a margin for its own thickness. */
const LIP = 0.12;
const MARGIN = 0.01;
/** No leaf hangs lower than this. */
const FOLIAGE_FLOOR = 2.6;
/** A clump has this many culms, or up to two more. */
const CULMS = 6;
/** Plumes below the tips, full and light, for a clump of six, seven and eight culms. */
const LOWER_SPRAYS = [
  [3, 0],
  [1, 1],
  [0, 0],
] as const;
/** A hedge has a clump about this often. */
const CLUMP_SPACING = 1.2;

interface Culm {
  readonly foot: Flat;
  /** How far the lower part leans per meter of height. */
  readonly lean: Flat;
  /** The direction the top bends in, and how much further it leans per meter. */
  readonly out: Flat;
  readonly bend: number;
  /** Where it bends, as a part of its height; never within reach. */
  readonly knee: number;
  readonly height: number;
  readonly radius: number;
  readonly color: string;
}

/** One stalk: straight up to a knee above head height, then bending outwards and thinning. */
function addCulm(prop: PropBuilder, culm: Culm): { knee: Point; tip: Point } {
  const { foot, lean, out, bend, height, radius } = culm;
  const kneeHeight = Math.min(Math.max(height * culm.knee, REACH + 0.15), height * 0.9);
  const knee: Point = [foot[0] + lean[0] * kneeHeight, kneeHeight, foot[1] + lean[1] * kneeHeight];
  const rise = height - kneeHeight;
  const tip: Point = [
    knee[0] + (lean[0] + out[0] * bend) * rise,
    height,
    knee[2] + (lean[1] + out[1] * bend) * rise,
  ];
  prop.sheet(wrap(tube([foot[0], 0, foot[1]], knee, radius, 5), CELLS.cane), culm.color);
  prop.sheet(wrap(tube(knee, tip, radius * 0.85, 3, TIP_RADIUS), CELLS.cane), culm.color);
  return { knee, tip };
}

interface Spray {
  readonly length: number;
  /** How steeply it hangs, in radians. */
  readonly droop: number;
  /** A full spray is three fans of leaves, a light one two. */
  readonly full: boolean;
  readonly color: string;
}

/** Half the width of a fan for the length of its spray. */
const FAN_WIDTH = 0.62;

/** A plume of leaves that hides the end of a culm, reaches out from it and hangs. */
function addSpray(
  prop: PropBuilder,
  random: () => number,
  from: Point,
  out: Flat,
  spray: Spray,
): void {
  const { length, droop, full, color } = spray;
  const leaves = new Leaves();
  const heading = Math.atan2(out[1], out[0]);
  const fans = full ? 3 : 2;
  for (let fan = 0; fan < fans; fan += 1) {
    // Side by side round the end of the culm, each hanging a little more or less.
    const angle = heading + (fan - (fans - 1) / 2) * 1.5 + (random() - 0.5) * 0.6;
    const fall = droop + 0.25 + (random() - 0.5) * 0.4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const half = length * (0.72 + random() * 0.16);
    const reach = [Math.cos(fall) * half, Math.sin(fall) * half] as const;
    const up = new Vector3(-cos * reach[0], reach[1], -sin * reach[0]);
    const right = new Vector3(-sin, (random() - 0.5) * 0.5, cos).multiplyScalar(length * FAN_WIDTH);
    const lowest = Math.abs(up.y) + Math.abs(right.y);
    const middle = new Vector3(
      from[0] + cos * (reach[0] - length * 0.12),
      Math.max(from[1] + length * 0.16 - reach[1], FOLIAGE_FLOOR + lowest),
      from[2] + sin * (reach[0] - length * 0.12),
    );
    const light = new Vector3(cos * 0.6, 0.8, sin * 0.6).normalize();
    const shade = 1.2 + (random() - 0.5) * 0.4;
    const warm = random() * 0.14;
    // The tips hang in the light, the stalks lie in the shade of the fans above.
    leaves.card(
      CELLS.bamboo,
      middle,
      right,
      up,
      light,
      { shade: shade * 0.82, warm },
      { shade: shade * 1.1, warm },
    );
  }
  prop.sheet(leaves.build(), color);
}

const midway = (from: Point, to: Point): Point => [
  (from[0] + to[0]) / 2,
  (from[1] + to[1]) / 2,
  (from[2] + to[2]) / 2,
];

/**
 * Bụi tre: a clump of bamboo, 6 to 8.5 m tall at scale 1, its culms leaning apart under sprays of
 * leaves. With `solid` its foot blocks the way; the leaves start well overhead either way. Clumps
 * differ by where they stand, or by `seed`. Meant for scales of 0.5 and up.
 */
export function addBambooClump(
  world: WorldBuilder,
  {
    scale = 1,
    solid = true,
    seed,
    ...origin
  }: Offset & { readonly scale?: number; readonly solid?: boolean; readonly seed?: number },
): void {
  const random = createRandom(seed ?? seedAt(origin.x ?? 0, origin.z ?? 0));
  world.place(origin, (prop) => {
    const radius = CLUMP_RADIUS * scale;
    if (solid) prop.solidCylinder(radius, SOLID_HEIGHT);
    const count = CULMS + Math.floor(random() * 3);
    // How far from the middle a culm may be at the height where it can still be touched.
    const room = radius + LIP - CULM_RADIUS * scale - MARGIN;
    const turn = random() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const angle = turn + ((i + random() * 0.6) / count) * Math.PI * 2;
      const out: Flat = [Math.cos(angle), Math.sin(angle)];
      const distance = (0.06 + random() * 0.16) * scale;
      const lean = Math.min(LEAN, Math.max(room - distance, 0) / REACH) * (0.45 + random() * 0.55);
      const { knee, tip } = addCulm(prop, {
        foot: [out[0] * distance, out[1] * distance],
        lean: [out[0] * lean, out[1] * lean],
        out,
        bend: 0.1 + random() * 0.14,
        knee: 0.42 + random() * 0.24,
        height: (6 + random() * 2.5) * scale,
        radius: CULM_RADIUS * scale,
        color: random() < 0.65 ? PALETTE.bamboo : PALETTE.bambooOld,
      });
      addSpray(prop, random, tip, out, {
        length: (1.15 + random() * 0.45) * scale,
        droop: 0.35 + random() * 0.35,
        full: i < 7,
        color: i % 3 === 2 ? PALETTE.leafLight : PALETTE.bambooLeaf,
      });
      // A clump of fewer culms is filled out with plumes further down.
      const [full, light] = LOWER_SPRAYS[count - CULMS] ?? [0, 0];
      if (i >= full + light) continue;
      const side: Flat = [-out[1], out[0]];
      addSpray(prop, random, midway(knee, tip), side, {
        length: 1.05 * scale,
        droop: 0.6,
        full: i < full,
        color: PALETTE.leafLight,
      });
    }
  });
}

/** Keeps a value between `-limit` and `limit`. */
const clamp = (value: number, limit: number): number => Math.min(Math.max(value, -limit), limit);

/**
 * Lũy tre: the bamboo hedge around a village. Clumps of bamboo fill the footprint over a skirt of
 * undergrowth and block the way as one box. Below head height everything stays inside the
 * footprint; higher up the culms lean out of it and their leaves hang over the path.
 */
export function addBambooHedge(
  world: WorldBuilder,
  { x, z, sizeX, sizeZ, seed }: WallFootprint & { readonly seed?: number },
): void {
  const alongX = sizeX >= sizeZ;
  const [length, thickness] = alongX ? [sizeX, sizeZ] : [sizeZ, sizeX];
  const [halfLength, halfThickness] = [length / 2, thickness / 2];
  const random = createRandom(seed ?? seedAt(x, z, sizeX, sizeZ));
  /** A spot or direction given along and across the hedge, in the prop's coordinates. */
  const flat = (along: number, across: number): Flat =>
    alongX ? [along, across] : [across, along];
  /** The lean that keeps a culm inside the footprint for as long as it can be touched. */
  const kept = (lean: number, foot: number, half: number): number => {
    const limit = half + LIP - CULM_RADIUS - MARGIN;
    return Math.min(Math.max(lean, (-limit - foot) / REACH), (limit - foot) / REACH);
  };

  world.place({ x, z }, (prop) => {
    prop.solidBox(sizeX, SOLID_HEIGHT, sizeZ);
    const clumps = Math.max(Math.round(length / CLUMP_SPACING), 1);
    const step = length / clumps;
    for (let i = 0; i < clumps; i += 1) {
      const middleAlong = -halfLength + (i + 0.5 + (random() - 0.5) * 0.3) * step;
      const middleAcross = (random() - 0.5) * Math.max(thickness - 0.7, 0);
      const count = 4 + (i % 2);
      for (let j = 0; j < count; j += 1) {
        const angle = random() * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const spread = 0.05 + random() * 0.12;
        const along = clamp(middleAlong + cos * spread, Math.max(halfLength - 0.08, 0));
        const across = clamp(middleAcross + sin * spread, Math.max(halfThickness - 0.08, 0));
        const lean = LEAN * (0.3 + random() * 0.5);
        const out = flat(cos, sin);
        const { knee, tip } = addCulm(prop, {
          foot: flat(along, across),
          lean: flat(kept(cos * lean, along, halfLength), kept(sin * lean, across, halfThickness)),
          out,
          bend: 0.08 + random() * 0.12,
          knee: 0.42 + random() * 0.24,
          height: 5.6 + random() * 2.6,
          radius: CULM_RADIUS,
          color: random() < 0.65 ? PALETTE.bamboo : PALETTE.bambooOld,
        });
        addSpray(prop, random, tip, out, {
          length: 1.2 + random() * 0.4,
          droop: 0.35 + random() * 0.35,
          full: j < 3,
          color: j % 3 === 1 ? PALETTE.leafLight : PALETTE.bambooLeaf,
        });
        if (j >= 2) continue;
        const lower = { length: 1.15, droop: 0.6, full: false, color: PALETTE.bambooLeaf };
        addSpray(prop, random, midway(knee, tip), [-out[1], out[0]], lower);
      }
    }
    addUndergrowth(prop, random, length, thickness, alongX);
  });
}
