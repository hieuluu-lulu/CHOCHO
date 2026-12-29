import { MathUtils } from 'three';

/** Result of `solveLimb`: reused, so that posing does not allocate. */
export const limb = { root: 0, bend: 0 };

/**
 * Bends a limb of two segments so that its end is `down` below and `forward` in front of its
 * root. `root` is the swing of the first segment, forward for positive, and `bend` how far the
 * joint between them is bent. A knee points forwards, an elbow backwards.
 */
export function solveLimb(
  down: number,
  forward: number,
  upper: number,
  lower: number,
  knee: boolean,
): void {
  const reach = MathUtils.clamp(
    Math.hypot(down, forward),
    Math.abs(upper - lower) + 1e-3,
    upper + lower - 1e-3,
  );
  const aim = Math.atan2(forward, down);
  const inner = Math.acos((upper ** 2 + reach ** 2 - lower ** 2) / (2 * upper * reach));
  limb.root = knee ? aim + inner : aim - inner;
  limb.bend = Math.PI - Math.acos((upper ** 2 + lower ** 2 - reach ** 2) / (2 * upper * lower));
}
