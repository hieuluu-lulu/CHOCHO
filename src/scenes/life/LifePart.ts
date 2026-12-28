import type { Camera, Object3D } from 'three';
import type { Pastime } from '../../game/pastimes/Pastime';

/** One side of the village's everyday life, as it is run and shown in a scene. */
export interface LifePart {
  readonly pastimes: readonly Pastime[];
  readonly object: Object3D;
  /** One simulation step, after that of the pastimes. */
  step(dt: number): void;
  /** Shows it all between the last two steps. */
  update(alpha: number, time: number): void;
  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(camera: Camera): void;
  describe(info: Record<string, number | string | boolean>): void;
  /** The player is back where they began, or begins all over. */
  reset(): void;
  dispose(): void;
}
