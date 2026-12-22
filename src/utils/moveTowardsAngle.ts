import { MathUtils } from 'three';

/** Turns `current` towards `target` (radians) along the shorter way, by at most `maxDelta`. */
export function moveTowardsAngle(current: number, target: number, maxDelta: number): number {
  const difference = MathUtils.euclideanModulo(target - current + Math.PI, Math.PI * 2) - Math.PI;
  return current + MathUtils.clamp(difference, -maxDelta, maxDelta);
}
