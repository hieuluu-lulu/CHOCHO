import { PALETTE } from '../../../data/palette';
import { applyRidgeUv } from '../surfaces';
import type { PropBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { tube, type Point } from './shapes';

export interface SweptRoof {
  /** Height of the eaves, and of the roof above them. */
  readonly y: number;
  readonly rise: number;
  /** Half the size at the eaves, and at the top, where it may end in a ridge. */
  readonly halfX: number;
  readonly halfZ: number;
  readonly topX: number;
  readonly topZ: number;
  /** How far the corners sweep up. */
  readonly lift: number;
  readonly z?: number;
}

const ALONG = 10;
const UP = 4;

/**
 * Mái cong: a hipped roof of tiles, steep at its top and flat at its eaves, whose corners sweep up
 * and out. Its eaves are edged with the round ends of tiles, and every corner carries a horn.
 */
export function addSweptRoof(prop: PropBuilder, plan: SweptRoof): void {
  const { y, rise, halfX, halfZ, topX, topZ, lift, z: middle = 0 } = plan;
  /** A point of one side: `along` it from -1 to 1, and `up` it from 0 to 1. */
  const at = (side: 0 | 1 | 2 | 3, along: number, up: number): Point => {
    const sweep = Math.abs(along) ** 4 * (1 - up) ** 2;
    const out = 1 + sweep * 0.045;
    const x = (halfX + (topX - halfX) * up) * out;
    const z = (halfZ + (topZ - halfZ) * up) * out;
    const height = y + rise * up ** 1.35 + lift * sweep;
    const sign = side < 2 ? -1 : 1;
    return side % 2 === 0
      ? [along * x, height, middle + sign * z]
      : [sign * x, height, middle + along * z];
  };
  // The rows of tiles run along the eaves of their side.
  const slopes = { x: new Facets(), z: new Facets() };
  const soffit = new Facets();
  for (const side of [0, 1, 2, 3] as const) {
    const tiles = side % 2 === 0 ? slopes.x : slopes.z;
    for (let step = 0; step < ALONG; step += 1) {
      const [a, b] = [(step / ALONG) * 2 - 1, ((step + 1) / ALONG) * 2 - 1];
      for (let row = 0; row < UP; row += 1) {
        const [low, high] = [row / UP, (row + 1) / UP];
        tiles.quad(at(side, a, low), at(side, b, low), at(side, b, high), at(side, a, high), [
          0,
          y - 40,
          middle,
        ]);
      }
      const [from, to] = [at(side, a, 0), at(side, b, 0)];
      const lower = ([x, height, z]: Point): Point => [
        x * 0.8,
        height - 0.12,
        middle + (z - middle) * 0.8,
      ];
      soffit.quad(from, to, lower(to), lower(from), [0, y + 40, middle]);
      prop.shape(tube(from, to, 0.075, 5), PALETTE.gold);
    }
  }
  for (const ridge of ['x', 'z'] as const) {
    const roof = slopes[ridge].build();
    applyRidgeUv(roof, ridge);
    prop.shape(roof, PALETTE.roofTerracotta, {}, 'roof');
  }
  prop.shape(soffit.build(), PALETTE.woodDark);
  for (const side of [0, 2] as const) {
    for (const end of [-1, 1]) {
      const corner = at(side, end, 0);
      const [cx, cy, cz] = corner;
      const out = side === 0 ? -1 : 1;
      const tip: Point = [cx + end * 0.42, cy + 0.62, cz + out * 0.42];
      prop.shape(tube(corner, tip, 0.12, 6, 0.02), PALETTE.gold);
      // The hip, a row of ridge tiles down to the horn.
      for (let row = 0; row < UP; row += 1)
        prop.shape(
          tube(at(side, end, row / UP), at(side, end, (row + 1) / UP), 0.1, 5),
          PALETTE.wallWhite,
        );
    }
  }
}
