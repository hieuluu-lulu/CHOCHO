import type { Spot } from '../navigation/Spot';

/** Somebody's hull as others see it: a keel, `half` to either side of its middle. */
export interface Hull extends Spot {
  yaw: number;
  half: number;
}

export const hull = (half: number): Hull => ({ x: 0, z: 0, yaw: 0, half });

/** How far a point is from the keel of a hull; where the hull points is `(aheadX, aheadZ)`. */
function fromKeel(
  x: number,
  z: number,
  of: Readonly<Hull>,
  aheadX: number,
  aheadZ: number,
): number {
  const [dx, dz] = [x - of.x, z - of.z];
  const along = Math.min(Math.max(dx * aheadX + dz * aheadZ, -of.half), of.half);
  return Math.hypot(dx - aheadX * along, dz - aheadZ * along);
}

/** How close two hulls are, from keel to keel; none at all if one lies across the other. */
export function hullsApart(a: Readonly<Hull>, b: Readonly<Hull>): number {
  const [ax, az, bx, bz] = [Math.sin(a.yaw), Math.cos(a.yaw), Math.sin(b.yaw), Math.cos(b.yaw)];
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const cross = ax * bz - az * bx;
  if (Math.abs(cross) > 1e-6) {
    // Where the two lines meet, along either of them.
    const onA = (dx * bz - dz * bx) / cross;
    const onB = (dx * az - dz * ax) / cross;
    if (Math.abs(onA) <= a.half && Math.abs(onB) <= b.half) return 0;
  }
  return Math.min(
    fromKeel(a.x + ax * a.half, a.z + az * a.half, b, bx, bz),
    fromKeel(a.x - ax * a.half, a.z - az * a.half, b, bx, bz),
    fromKeel(b.x + bx * b.half, b.z + bz * b.half, a, ax, az),
    fromKeel(b.x - bx * b.half, b.z - bz * b.half, a, ax, az),
  );
}
