import { Vector3, type BufferGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { CELLS, onSheet } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { Offset, PropBuilder } from '../WorldBuilder';
import { createPitchedRoof, type RoofPlan } from './countryParts';
import { Facets } from './facets';
import { loft, shaded, wrap } from './loft';
import type { Point } from './shapes';
import { seedAt } from './variation';

/** How thick the thatch is above the plan, and how much it bulges in the middle of a slope. */
const THICK = 0.13;
const BULGE = 0.07;
/** Bundles are tied on in rows this far apart up the slope, each about this wide. */
const ROW = 0.52;
const BUNDLE = 0.62;
/** Their ragged ends reach this far below the eaves unless told. */
const HANG = 0.04;
/** Along the eaves: how high up they begin, half the width of a bunch, and how close they hang. */
const FRINGE = { top: 0.17, half: 0.32, spacing: 0.3 } as const;
/** The sheet of straw is laid on in pieces of about this size. */
const PIECE = 0.75;

/** One slope of a roof: its eave and its ridge from left to right, as seen from outside. */
interface Slope {
  readonly eave: readonly [Vector3, Vector3];
  readonly ridge: readonly [Vector3, Vector3];
}

function slopesOf({ minX, maxX, halfZ, rise, ridge: [from, to] }: RoofPlan): readonly Slope[] {
  const spot = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const slopes: Slope[] = [
    {
      eave: [spot(maxX, 0, -halfZ), spot(minX, 0, -halfZ)],
      ridge: [spot(to, rise, 0), spot(from, rise, 0)],
    },
    {
      eave: [spot(minX, 0, halfZ), spot(maxX, 0, halfZ)],
      ridge: [spot(from, rise, 0), spot(to, rise, 0)],
    },
  ];
  // A ridge that ends short of the eaves leaves a slope at that end, too.
  if (from > minX + 0.05)
    slopes.push({
      eave: [spot(minX, 0, -halfZ), spot(minX, 0, halfZ)],
      ridge: [spot(from, rise, 0), spot(from, rise, 0)],
    });
  if (to < maxX - 0.05)
    slopes.push({
      eave: [spot(maxX, 0, halfZ), spot(maxX, 0, -halfZ)],
      ridge: [spot(to, rise, 0), spot(to, rise, 0)],
    });
  return slopes;
}

/** Points on a slope by shares of the way: along it, and from the eave up to the ridge. */
function onSlope({ eave, ridge }: Slope, out: Vector3): (along: number, up: number) => Vector3 {
  return (along, up) =>
    eave[0]
      .clone()
      .lerp(eave[1], along)
      .lerp(ridge[0].clone().lerp(ridge[1], along), up)
      .addScaledVector(
        out,
        THICK * 0.6 * Math.min(0.2 + up * 4, 1) + Math.sin(Math.PI * Math.min(up * 1.1, 1)) * BULGE,
      );
}

function outwards({ eave, ridge }: Slope): Vector3 {
  const up = ridge[0].clone().add(ridge[1]).sub(eave[0]).sub(eave[1]);
  return eave[1].clone().sub(eave[0]).cross(up).normalize();
}

/** The body of the thatch on one slope: straw lying down the slope, piece by piece. */
function straw(slope: Slope): BufferGeometry {
  const out = outwards(slope);
  const at = onSlope(slope, out);
  const [length, height] = [
    slope.eave[0].distanceTo(slope.eave[1]),
    slope.eave[0]
      .clone()
      .lerp(slope.eave[1], 0.5)
      .distanceTo(slope.ridge[0].clone().lerp(slope.ridge[1], 0.5)),
  ];
  const [columns, rows] = [
    Math.max(Math.round(length / PIECE), 2),
    Math.max(Math.round(height / PIECE), 2),
  ];
  const facets = new Facets();
  const uvs: number[] = [];
  const behind = at(0.5, 0.5).addScaledVector(out, -5).toArray() as Point;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const corners = [
        [column, row],
        [column + 1, row],
        [column + 1, row + 1],
        [column, row + 1],
      ] as const;
      const [a, b, c, d] = corners.map(([x, y]) => at(x / columns, y / rows).toArray() as Point);
      if (!a || !b || !c || !d) continue;
      facets.quad(a, b, c, d, behind);
      // To and fro, so that the pieces meet without a seam.
      const lay = ([x, y]: readonly [number, number]): number[] =>
        onSheet(CELLS.straw, x % 2, y % 2);
      for (const corner of [0, 1, 2, 0, 2, 3]) uvs.push(...lay(corners[corner] ?? [0, 0]));
    }
  }
  const body = facets.build();
  const laid = body.getAttribute('uv');
  for (let corner = 0; corner < laid.count; corner += 1)
    laid.setXY(corner, uvs[corner * 2] ?? 0, uvs[corner * 2 + 1] ?? 0);
  return body;
}

/** Straws that hang from the edge of a slope and hide where it ends. */
function fringe(bundles: Leaves, random: () => number, slope: Slope, hang: number): void {
  const [from, to] = slope.eave;
  const length = from.distanceTo(to);
  const across = to.clone().sub(from).normalize();
  const out = outwards(slope).setY(0).normalize();
  const count = Math.max(Math.round(length / FRINGE.spacing), 1);
  const half = Math.min(FRINGE.half, length / 2);
  for (let index = 0; index < count; index += 1) {
    const along = Math.min(Math.max(((index + random()) / count) * length, half), length - half);
    const long = (FRINGE.top + hang) / 2 - random() * 0.015;
    const middle = from
      .clone()
      .addScaledVector(across, along)
      .addScaledVector(out, 0.03 + random() * 0.02);
    middle.y += FRINGE.top - long;
    const shade = 0.72 + random() * 0.3;
    bundles.card(
      CELLS.grass,
      middle,
      across.clone().multiplyScalar(half),
      new Vector3(0, -long, 0).addScaledVector(out, long * 0.2),
      out.clone().setY(0.5).normalize(),
      { shade: shade * 0.85, warm: random() * 0.08 },
      { shade: shade * 1.1 },
    );
  }
}

export interface ThatchOptions {
  /** How far the ragged ends reach below the eaves. */
  readonly hang?: number;
  /** Whether one looks up into it from below, instead of at a level underside. */
  readonly hollow?: boolean;
  /** How much larger the bundles are than on the roof of a hut. */
  readonly large?: number;
}

/** The slopes of a roof as they are seen from under it. */
function createHollow(plan: RoofPlan): BufferGeometry {
  const facets = new Facets();
  const above: Point = [0, plan.rise + 50, 0];
  for (const { eave, ridge } of slopesOf(plan)) {
    const [a, b, c, d] = [eave[0], eave[1], ridge[1], ridge[0]].map((at) => at.toArray() as Point);
    if (a && b && c && d) facets.quad(a, b, c, d, above);
  }
  return facets.build();
}

/**
 * Mái lá: a roof of thatch, tied on in rows of bundles whose ragged ends hang over one another and
 * over the eaves, with a roll of straw along the ridge. It weathers from the ridge down to the
 * eaves. Returns the height of the ridge above `at`.
 */
export function addThatch(
  prop: PropBuilder,
  plan: RoofPlan,
  at: Offset,
  { hang = HANG, hollow = false, large = 1 }: ThatchOptions = {},
): number {
  const [pitch, bundle] = [ROW * large, BUNDLE * large];
  const random = createRandom(seedAt(plan.halfZ, plan.maxX - plan.minX, plan.rise));
  // The rafters and the underside, in the shade.
  prop.shape(
    shaded(hollow ? createHollow(plan) : createPitchedRoof(plan), () => 0.28),
    PALETTE.strawShade,
    at,
  );
  const bundles = new Leaves();
  for (const slope of slopesOf(plan)) {
    prop.sheet(
      shaded(straw(slope), ({ y }) => 0.86 + (y / plan.rise) * 0.3),
      PALETTE.thatch,
      at,
    );
    const out = outwards(slope);
    const spot = onSlope(slope, out);
    const height = spot(0.5, 0).distanceTo(spot(0.5, 1));
    const rows = Math.max(Math.round(height / pitch), 2);
    const light = out
      .clone()
      .multiplyScalar(0.8)
      .add(new Vector3(0, 0.5, 0))
      .normalize();
    for (let row = 0; row < rows; row += 1) {
      const up = row / rows;
      const [left, right] = [spot(0, up), spot(1, up)];
      const length = left.distanceTo(right);
      const count = Math.max(Math.round(length / (bundle * 0.8)), 1);
      const across = right.clone().sub(left).normalize();
      for (let index = 0; index < count; index += 1) {
        const wide = Math.min(bundle / 2, length / 2) * (0.95 + random() * 0.2);
        // Within the slope, so that the hips stay clean.
        const edge = Math.min(wide / length, 0.5);
        const along = Math.min(
          Math.max((index + 0.5 + (random() - 0.5) * 0.3) / count, edge),
          1 - edge,
        );
        const foot = spot(along, up);
        const down = foot
          .clone()
          .sub(spot(along, up + 0.5 / rows))
          .normalize();
        const long = (pitch * (1.15 + random() * 0.35)) / 2;
        const below = row === 0 ? hang + random() * 0.03 : 0.12 + random() * 0.08;
        const middle = foot
          .addScaledVector(down, below - long)
          .addScaledVector(out, 0.035 + (index % 2) * 0.012);
        const shade = 0.86 + up * 0.32 + random() * 0.22;
        bundles.card(
          CELLS.grass,
          middle,
          across.clone().multiplyScalar(wide),
          down.multiplyScalar(long),
          light,
          { shade, warm: random() * 0.08 },
          { shade: shade * 0.8 },
        );
      }
    }
  }
  for (const slope of slopesOf(plan)) fringe(bundles, random, slope, hang);
  prop.sheet(bundles.build(), PALETTE.straw, at);

  // A roll of straw over the ridge, sagging a little between its ends.
  const [from, to] = plan.ridge;
  const roll = Array.from({ length: 7 }, (_, index) => {
    const share = index / 6;
    const sag = Math.sin(share * Math.PI) * 0.04;
    const thick = index === 0 || index === 6 ? 0 : 0.13;
    return {
      at: [from - 0.12 + (to - from + 0.24) * share, plan.rise + 0.05 - sag, 0] as Point,
      wide: thick * 1.35,
      up: thick,
    };
  });
  prop.sheet(
    shaded(wrap(loft(roll, { sides: 8 }), CELLS.straw, 3), ({ y }) => 0.9 + (y - plan.rise) * 1.6),
    PALETTE.thatch,
    at,
  );
  return plan.rise + THICK;
}
