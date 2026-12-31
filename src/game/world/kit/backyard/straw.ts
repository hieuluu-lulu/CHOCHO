import { Vector3 } from 'three';
import { PALETTE } from '../../../../data/palette';
import { createRandom } from '../../../../utils/createRandom';
import { CELLS } from '../../foliage/atlas';
import { Leaves } from '../../foliage/Leaves';
import type { Offset, PropBuilder } from '../../WorldBuilder';
import { mottle } from '../../weathering';
import { shaded, skin, wrap } from '../loft';

const SIDES = 16;
const LIGHT = new Vector3(0, 1, 0);

/** Where straw lies: an oval, so high in its middle. */
export interface StrawBed extends Offset {
  readonly halfX: number;
  readonly halfZ: number;
  readonly height: number;
  readonly seed?: number;
}

/** The hollow of a nest lies at this share of its height. */
export const HOLLOW = 0.5;

/** From the edge of an oval to its middle: `[share of its size, share of its height]`. */
type Profile = readonly (readonly [out: number, up: number])[];
const HEAP: Profile = [
  [1, 0],
  [0.86, 0.62],
  [0.5, 0.94],
  [0, 1],
];
/** Whoever lies in it has pressed the middle down, and turned the straw into a ring round it. */
const NEST: Profile = [
  [1, 0],
  [0.95, 0.42],
  [0.8, 0.9],
  [0.68, 1],
  [0.52, 0.78],
  [0.3, HOLLOW],
  [0, HOLLOW],
];

/**
 * Wisps that lie on it: most of them round its edge, where a bare one would look cut out, and those
 * of a nest along its rim, the way it is turned.
 */
function scatter(leaves: Leaves, bed: StrawBed, profile: Profile, random: () => number): void {
  const { x = 0, y = 0, z = 0, halfX, halfZ, height } = bed;
  const nest = profile === NEST;
  const mean = (halfX + halfZ) / 2;
  const wisp = (out: number, count: number, size: number, astray: number): void => {
    for (let index = 0; index < count; index += 1) {
      const angle = ((index + random() * 0.8) / count) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const turn = angle + Math.PI / 2 + (random() - 0.5) * astray;
      const [long, wide] = [size * (0.85 + random() * 0.4), size * (0.5 + random() * 0.25)];
      // As steep as what it lies on, from a little farther out to a little farther in.
      const [outer, inner] = [out + (wide / mean) * 0.7, Math.max(out - (wide / mean) * 0.7, 0)];
      const rise = (heightAt(profile, inner) - heightAt(profile, outer)) * height * 0.5;
      const lift = Math.max(heightAt(profile, out) * height, rise) + 0.012 + random() * 0.012;
      leaves.card(
        CELLS.grass,
        new Vector3(x + cos * halfX * out, y + lift, z + sin * halfZ * out),
        new Vector3(cos * wide, -rise, sin * wide),
        new Vector3(Math.cos(turn) * long, 0.006, Math.sin(turn) * long),
        LIGHT,
        { shade: 0.95 + random() * 0.45, warm: random() * 0.08 },
        { shade: 0.8 + random() * 0.2 },
      );
    }
  };
  const round = Math.max(Math.round(mean * 22), 6);
  const size = 0.09 + mean * 0.16;
  wisp(0.97, round, size, 1.1);
  wisp(nest ? 0.72 : 0.62, Math.round(round * 0.8), size, nest ? 0.5 : 2.6);
  wisp(nest ? 0.42 : 0.24, Math.round(round * 0.4), size * 0.8, nest ? 0.7 : 3);
}

function heightAt(profile: Profile, out: number): number {
  if (out >= 1) return 0;
  for (let index = 1; index < profile.length; index += 1) {
    const [outer, inner] = [profile[index - 1], profile[index]];
    if (!outer || !inner || out < inner[0]) continue;
    const share = (out - inner[0]) / Math.max(outer[0] - inner[0], 1e-6);
    return inner[1] + (outer[1] - inner[1]) * share;
  }
  return profile.at(-1)?.[1] ?? 0;
}

function lay(prop: PropBuilder, bed: StrawBed, profile: Profile): void {
  const { x = 0, y = 0, z = 0, halfX, halfZ, height, seed = 1 } = bed;
  const random = createRandom(seed);
  const rings = profile.map(([out, up]) =>
    Array.from({ length: SIDES + 1 }, (_, side) => {
      const angle = ((side % SIDES) / SIDES) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      // Forked in by hand: never quite round.
      const reach = out * (0.94 + mottle(cos * 2 + seed * 3.7, sin * 2 + seed) * 0.12);
      return new Vector3(cos * halfX * reach, up * height, sin * halfZ * reach);
    }),
  );
  const heap = wrap(
    skin(
      rings,
      profile.map((_, ring) => ring / (profile.length - 1)),
    ),
    CELLS.straw,
  );
  const deepest = profile === NEST ? 0.7 : 0.86;
  prop.sheet(
    shaded(heap, ({ x: atX, y: atY, z: atZ }) => {
      const up = height > 0 ? atY / height : 1;
      return deepest + up * 0.34 + (mottle(atX * 6 + seed, atZ * 6) - 0.5) * 0.24;
    }),
    PALETTE.straw,
    { x, y, z },
  );
  const wisps = new Leaves({ under: false });
  scatter(wisps, bed, profile, random);
  prop.sheet(wisps.build(), PALETTE.straw);
}

/** Straw to lie on, thrown down and trodden a little. */
export function addStrawBed(prop: PropBuilder, bed: StrawBed): void {
  lay(prop, bed, HEAP);
}

/** Ổ rơm: a nest, with a hollow in it where eggs lie, `HOLLOW` of its height over the ground. */
export function addStrawNest(prop: PropBuilder, bed: StrawBed): void {
  lay(prop, bed, NEST);
}

/** The end of a small roof of thatch, whose ridge runs along X: where it is and which way it looks. */
interface Gable {
  readonly x: number;
  readonly out: 1 | -1;
}

/** Straw that hangs down along the slanting edges of such a roof and hides how thick it is. */
export function hangFromEdges(
  leaves: Leaves,
  { halfZ, rise }: { readonly halfZ: number; readonly rise: number },
  { x, out }: Gable,
  random: () => number,
): void {
  const slope = Math.hypot(halfZ, rise);
  const light = new Vector3(out, 0.6, 0).normalize();
  const count = Math.max(Math.round(slope / 0.17), 2);
  for (const side of [-1, 1])
    for (let bunch = 0; bunch < count; bunch += 1) {
      const up = (bunch + 0.4 + random() * 0.2) / count;
      const long = 0.12 + random() * 0.05;
      const shade = 0.82 + random() * 0.36;
      // They hang straight down, whatever the slope, from a little over its edge.
      leaves.card(
        CELLS.grass,
        new Vector3(
          x + out * (0.015 + random() * 0.025),
          up * rise + 0.1 - long * 0.62,
          side * halfZ * (1 - up),
        ),
        new Vector3(0, (rise / slope) * 0.09, (-side * halfZ * 0.15) / slope),
        new Vector3(0, -long, -side * long * 0.12),
        light,
        { shade, warm: random() * 0.08 },
        { shade: shade * 0.85 },
      );
    }
}

/** A gable closed with bundles of straw that are tied on in rows, one hanging over the other. */
export function closeWithStraw(
  leaves: Leaves,
  { halfZ, rise }: { readonly halfZ: number; readonly rise: number },
  { x, out }: Gable,
  random: () => number,
): void {
  const light = new Vector3(out, 0.35, 0).normalize();
  const rows = Math.max(Math.round(rise / 0.24), 2);
  for (let row = 0; row < rows; row += 1) {
    const [high, share] = [rise / rows, (rows - row) / rows];
    const count = Math.max(Math.round((halfZ * 2 * share) / 0.32), 1);
    for (let bundle = 0; bundle < count; bundle += 1) {
      const wide = (halfZ * share) / count;
      const shade = 0.7 + random() * 0.25 - share * 0.1;
      leaves.card(
        CELLS.grass,
        new Vector3(
          x + out * (0.012 + row * 0.012),
          (row + 0.42) * high,
          ((bundle + 0.5) / count - 0.5) * 2 * halfZ * share,
        ),
        new Vector3(0, 0, wide * 1.12),
        new Vector3(0, -high * 0.66, 0),
        light,
        { shade, warm: random() * 0.06 },
        { shade: shade * 0.9 },
      );
    }
  }
}
