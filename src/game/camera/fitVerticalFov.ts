import { MathUtils } from 'three';

const MAX_VERTICAL_FOV = 100;

/**
 * Vertical field of view (degrees) for an aspect ratio. Wide viewports use `baseFov`; narrow ones
 * (portrait phones) widen it so at least `minHorizontalFov` stays visible.
 */
export function fitVerticalFov(aspect: number, baseFov: number, minHorizontalFov: number): number {
  const halfWidth = Math.tan(MathUtils.degToRad(minHorizontalFov) / 2);
  const required = MathUtils.radToDeg(2 * Math.atan(halfWidth / aspect));
  return Math.min(Math.max(baseFov, required), MAX_VERTICAL_FOV);
}
