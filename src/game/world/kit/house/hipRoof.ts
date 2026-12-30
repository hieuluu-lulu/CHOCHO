import type { Vector3 } from 'three';
import { PALETTE } from '../../../../data/palette';
import { applyRidgeUv } from '../../surfaces';
import { mottle } from '../../weathering';
import type { PropBuilder } from '../../WorldBuilder';
import {
  COUNTRY_HOUSE_VERANDA,
  OVERHANG,
  ROOF_THICKNESS,
  type CountryHouseFrame,
} from '../countryHouseFrame';
import { Facets } from '../facets';
import { shaded } from '../loft';
import { tube, type Point } from '../shapes';
import { addTileEnds, age, createSlab } from '../tiles';
import type { HouseModule } from './site';
import { addRidgeBeam } from './tiledRoof';

/** Pieces along a side, and from the eaves to the ridge. */
const ALONG = 6;
const UP = 4;

export interface HipRoofPlan {
  /** The middle of the roof along X, and the height of its eaves. */
  readonly x?: number;
  readonly y: number;
  readonly rise: number;
  /** Half its size at the eaves, and half the length of its ridge, which runs along X. */
  readonly halfX: number;
  readonly halfZ: number;
  readonly ridge: number;
  /** How far its corners sweep up. */
  readonly lift: number;
}

/**
 * Mái bốn: tiles on four slopes that hang through a little, corners that sweep up, and limewashed
 * hips that run down to them from both ends of the ridge.
 */
export function addHipRoof(
  prop: PropBuilder,
  plan: HipRoofPlan,
  tiles: string,
  mortar: string = PALETTE.wallWhite,
): void {
  const { x: aside = 0, y, rise, halfX, halfZ, ridge, lift } = plan;
  /** A point of one side: `along` it from -1 to 1, and `up` it from 0 to 1. */
  const at = (side: 0 | 1 | 2 | 3, along: number, up: number): Point => {
    const sweep = Math.abs(along) ** 3 * (1 - up) ** 2;
    const [x, z] = [halfX + (ridge - halfX) * up, halfZ * (1 - up)];
    const height = y + rise * up ** 1.12 + lift * sweep;
    const sign = side < 2 ? -1 : 1;
    return side % 2 === 0
      ? [aside + along * x, height, sign * z]
      : [aside + sign * x, height, along * z];
  };
  const slopes = { x: new Facets(), z: new Facets() };
  const soffit = new Facets();
  const [below, above]: Point[] = [
    [aside, y - 40, 0],
    [aside, y + 40, 0],
  ];
  for (const side of [0, 1, 2, 3] as const) {
    const facets = side % 2 === 0 ? slopes.x : slopes.z;
    for (let step = 0; step < ALONG; step += 1) {
      const [a, b] = [(step / ALONG) * 2 - 1, ((step + 1) / ALONG) * 2 - 1];
      for (let row = 0; row < UP; row += 1) {
        const [low, high] = [row / UP, (row + 1) / UP];
        const corners = [at(side, a, low), at(side, b, low), at(side, b, high), at(side, a, high)];
        const [p, q, r, s] = corners;
        if (p && q && r && s && below) facets.quad(p, q, r, s, below);
      }
      // The boards under the overhang, back to the walls.
      const [from, to] = [at(side, a, 0), at(side, b, 0)];
      const inner = ([x, height, z]: Point): Point => [
        aside + (x - aside) * 0.8,
        height - 0.02,
        z * 0.8,
      ];
      if (above) soffit.quad(from, to, inner(to), inner(from), above);
      if (step % 2 === 0)
        addTileEnds(prop, from, at(side, b + 2 / ALONG, 0), { heart: [aside, 0, 0] });
    }
  }
  for (const along of ['x', 'z'] as const) {
    const roof = slopes[along].build();
    applyRidgeUv(roof, along);
    prop.shape(shaded(roof, weathered(y, rise)), tiles, {}, 'roof');
  }
  prop.shape(soffit.build(), PALETTE.woodDark);
  for (const side of [0, 2] as const)
    for (const end of [-1, 1])
      for (let row = 0; row < UP; row += 1) {
        const [low, high] = [at(side, end, row / UP), at(side, end, (row + 1) / UP)];
        prop.shape(tube(low, high, 0.1, 5), mortar);
      }
}

/** Darker towards the eaves, with moss where the rain collects. */
function weathered(y: number, rise: number): (spot: Vector3) => readonly [number, number, number] {
  return ({ x, y: height, z }) => {
    const down = 1 - Math.min(Math.max((height - y) / rise, 0), 1);
    const moss = Math.max(mottle(x * 0.7 + 3, z * 0.9 + 5) - 0.45, 0) * down;
    const tone = 1.06 - down * 0.16 + (mottle(x * 1.6, z * 0.6) - 0.5) * 0.2;
    return [tone * (1 - moss * 0.75), tone * (1 - moss * 0.35), tone * (1 - moss * 0.6)];
  };
}

/** How far the four slopes reach past the walls, how steep they are, and how far they sweep up. */
const MAIN = { reach: 0.42, pitch: 0.7, lift: 0.26 } as const;
/** Rise of the roof over the veranda per meter. */
export const LEAN_TO_PITCH = 0.3;

/** The four slopes over the body of a house like this. */
function planOf({ width, depth, wallHeight }: CountryHouseFrame): HipRoofPlan {
  const [halfX, halfZ] = [width / 2 + MAIN.reach, depth / 2 + MAIN.reach];
  const rise = halfZ * MAIN.pitch;
  const y = wallHeight - 0.17;
  return { y, rise, halfX, halfZ, ridge: Math.max(halfX - halfZ * 0.85, 0.5), lift: MAIN.lift };
}

/** Nothing of such a roof reaches higher over the walls than this. */
export const hipRoofRise = (depth: number): number =>
  (depth / 2 + MAIN.reach) * MAIN.pitch - 0.17 + ROOF_THICKNESS + 0.62;

/** The veranda has a roof of its own, which lies under the eaves of the other. */
export const hippedRoof: HouseModule = (world, { frame, look }) => {
  world.place({}, (prop) => {
    const plan = planOf(frame);
    const mortar = look.ridge ?? PALETTE.wallWhite;
    addHipRoof(prop, plan, look.roof, mortar);
    addRidgeBeam(prop, plan.ridge * 2 + 0.24, plan.y + plan.rise - 0.04, mortar);
    for (const end of [-1, 1]) {
      // The ends of the ridge roll up like a wave.
      const [x, y] = [end * (plan.ridge + 0.26), plan.y + plan.rise + 0.3];
      const curl: readonly Point[] = [
        [x, y, 0],
        [x + end * 0.2, y + 0.16, 0],
        [x + end * 0.16, y + 0.34, 0],
        [x, y + 0.32, 0],
      ];
      curl.slice(1).forEach((to, index) => {
        const from = curl[index];
        if (from)
          prop.shape(tube(from, to, 0.075 - index * 0.016, 6, 0.06 - index * 0.016), mortar);
      });
    }

    const run = COUNTRY_HOUSE_VERANDA + OVERHANG.front;
    const slope = Math.atan(LEAN_TO_PITCH);
    const [cos, sin] = [Math.cos(slope), Math.sin(slope)];
    const length = frame.width + OVERHANG.side * 2;
    const eave = frame.front - run;
    const low = frame.under(eave);
    // Laid out as if its ridge were in the wall behind it.
    const lean = createSlab(length, ROOF_THICKNESS, run / cos).rotateX(-slope);
    lean.translate(
      0,
      low + (LEAN_TO_PITCH * run) / 2 + (cos * ROOF_THICKNESS) / 2,
      -run / 2 - (sin * ROOF_THICKNESS) / 2,
    );
    applyRidgeUv(lean, 'x');
    prop.shape(age(lean, length, run), look.roof, { z: frame.front }, 'roof');
    addTileEnds(prop, [0.2 - length / 2, low + 0.05, eave], [length / 2 - 0.2, low + 0.05, eave]);
    for (const end of [-1, 1]) {
      const x = end * (length / 2 - 0.05);
      const from: Point = [x, low + ROOF_THICKNESS + 0.02, eave + 0.02];
      const to: Point = [x, low + LEAN_TO_PITCH * run + ROOF_THICKNESS + 0.02, frame.front];
      prop.shape(tube(from, to, 0.09, 6), mortar);
    }
  });
};
