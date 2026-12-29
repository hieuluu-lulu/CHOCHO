import { PALETTE } from '../../../../data/palette';
import type { PropBuilder } from '../../WorldBuilder';
import { faceted, turned } from '../shapes';

/** Con tiện: a turned baluster of concrete, from its foot to the rail. */
const BALUSTER = [
  [0.036, 0],
  [0.066, 0.22],
  [0.028, 0.47],
  [0.05, 0.56],
] as const;
const EVERY = 0.42;
const POST = 0.2;
export const RAIL_HEIGHT = 0.68;

/**
 * A balustrade along X or along Z, between two posts with a ball on each. It keeps nobody out by
 * itself.
 */
export function addBalustrade(
  prop: PropBuilder,
  [x1, z1]: readonly [x: number, z: number],
  [x2, z2]: readonly [x: number, z: number],
  y: number,
  color: string,
): void {
  const long = Math.hypot(x2 - x1, z2 - z1);
  const along = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  const middle = { x: (x1 + x2) / 2, z: (z1 + z2) / 2 };
  const count = Math.max(Math.round((long - POST) / EVERY), 1);
  const [wide, deep] = along ? [long, 0.13] : [0.13, long];
  prop.box(color, wide, 0.07, deep, { ...middle, y });
  prop.box(color, wide, 0.08, deep + (along ? 0.04 : 0), { ...middle, y: y + 0.6 });
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    const at = { x: x1 + (x2 - x1) * share, y: y + 0.05, z: z1 + (z2 - z1) * share };
    prop.shape(turned(BALUSTER, 5), color, at);
  }
}

/** A square post at the corner of a balustrade, with a ball on it. */
export function addNewel(prop: PropBuilder, x: number, z: number, y: number, color: string): void {
  const post = turned(
    [
      [0.15, 0],
      [0.13, 0.06],
      [0.13, 0.72],
      [0.17, 0.75],
      [0.17, 0.8],
      [0, 0.8],
    ],
    4,
  );
  prop.shape(faceted(post).rotateY(Math.PI / 4), color, { x, y, z });
  const ball = turned(
    [
      [0.05, 0],
      [0.1, 0.07],
      [0.085, 0.15],
      [0, 0.2],
    ],
    8,
  );
  prop.shape(ball, PALETTE.wallWhite, { x, y: y + 0.79, z });
}
