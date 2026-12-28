import type { Vector3 } from 'three';

/**
 * From where a table is looked at by whoever sits at it, so that one sees what their hands do on it
 * and not their own back: a board, or the mat on which the cakes are wrapped.
 */
export interface TableSight {
  /** What is looked at. */
  readonly middle: Vector3;
  /** The way the camera looks, and how steeply down. */
  readonly yaw: number;
  readonly pitch: number;
  /** So much higher than usual it is over what it looks at. */
  readonly lift: number;
}
