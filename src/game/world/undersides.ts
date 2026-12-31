/** Whatever lies no higher than this lies on the ground, or under it. */
const GROUND = 0.001;
/** A face looks straight down if this much of it does. */
const DOWN = 0.99;
/** The square of twice the area of a face that has collapsed into a line, or nearly. */
const NOTHING = 1e-20;

/**
 * Whether nobody can ever see a face, given by where its three corners begin in `spots`, which are
 * world coordinates: the undersides that rest on level ground, of boxes, posts and jars, and what
 * has collapsed into a line, as at the pole of a ball. The shadow of a shape stays the same without
 * them, since the sun does not get in from below.
 */
export function isUnseen(spots: ArrayLike<number>, i: number, j: number, k: number): boolean {
  const x = spots[i] ?? 0;
  const y = spots[i + 1] ?? 0;
  const z = spots[i + 2] ?? 0;
  const jy = spots[j + 1] ?? 0;
  const ky = spots[k + 1] ?? 0;
  const ax = (spots[j] ?? 0) - x;
  const ay = jy - y;
  const az = (spots[j + 2] ?? 0) - z;
  const bx = (spots[k] ?? 0) - x;
  const by = ky - y;
  const bz = (spots[k + 2] ?? 0) - z;
  const up = az * bx - ax * bz;
  const across = ay * bz - az * by;
  const along = ax * by - ay * bx;
  const area = across * across + up * up + along * along;
  if (area < NOTHING) return true;
  return y <= GROUND && jy <= GROUND && ky <= GROUND && up < -DOWN * Math.sqrt(area);
}
