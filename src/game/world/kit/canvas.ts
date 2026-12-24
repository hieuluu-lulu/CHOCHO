import { PALETTE } from '../../../data/palette';
import { mottle } from '../weathering';
import type { PropBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import { shaded } from './loft';
import type { Point } from './shapes';

export interface CanvasOptions {
  readonly width: number;
  /** Where it is tied to the wall, and where its outer edge hangs. */
  readonly back: number;
  readonly edge: number;
  readonly high: number;
  readonly low: number;
  readonly color: string;
  /** About how wide a stripe is. */
  readonly stripe: number;
  /** How far the valance hangs below the outer edge, its scallops included. */
  readonly valance: number;
}

/** Pieces from the wall to the edge, and corners of one scallop. */
const ROWS = 5;
const SCALLOP = 5;
/** The cloth hangs through by this much of its length. */
const SAG = 0.05;

/**
 * Mái hiên: a striped canvas over a front that faces -Z, hanging through a little between the wall
 * and its rod, with a scalloped valance. It can be seen from above and from below, where the sun
 * comes through it.
 */
export function addCanvas(
  prop: PropBuilder,
  { width, back, edge, high, low, color, stripe, valance }: CanvasOptions,
): void {
  const stripes = Math.max(5, Math.round(width / stripe) | 1);
  const reach = back - edge;
  const row = (index: number): readonly [y: number, z: number] => {
    const share = index / ROWS;
    const sag = Math.sin(share * Math.PI) * reach * SAG;
    return [high + (low - high) * share - sag, back - reach * share];
  };
  const cloths = [new Facets(), new Facets()] as const;
  for (let index = 0; index < stripes; index += 1) {
    const cloth = cloths[index % 2 ? 1 : 0];
    const [a, b] = [(index / stripes - 0.5) * width, ((index + 1) / stripes - 0.5) * width];
    for (const inside of [-9, 9]) {
      for (let piece = 0; piece < ROWS; piece += 1) {
        const [[nearY, nearZ], [farY, farZ]] = [row(piece), row(piece + 1)];
        cloth.quad(
          [a, nearY, nearZ],
          [b, nearY, nearZ],
          [b, farY, farZ],
          [a, farY, farZ],
          [0, inside, back],
        );
      }
      const [middle, half] = [(a + b) / 2, (b - a) / 2];
      const rim = Array.from({ length: SCALLOP + 1 }, (_, corner): Point => {
        const angle = (corner / SCALLOP) * Math.PI;
        const down = valance * (0.45 + Math.sin(angle) * 0.55);
        return [middle - Math.cos(angle) * half, low - down, edge - Math.sin(angle) * 0.012];
      });
      cloth.fan(
        [middle, low, edge],
        [[a, low, edge], ...rim, [b, low, edge]],
        [0, low, edge + inside],
        false,
      );
    }
  }
  cloths.forEach((cloth, index) => {
    const faded = shaded(cloth.build(), ({ x, y, z }, normal) => {
      // Dust settles in the hollow; from below, the light comes through.
      const dust = mottle(x * 1.6 + back, z * 2.2) * 0.16;
      const under = normal.y < -0.3 ? 0.86 : 1;
      return (1.04 - dust - (y < low - 0.01 ? 0.08 : 0)) * under;
    });
    prop.shape(faded, index ? PALETTE.wallWhite : color);
  });
}
