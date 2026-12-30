import type { Camera, Object3D } from 'three';
import type { GameBoard } from '../game/GameplayHud';
import type { Pastime } from '../game/pastimes/Pastime';
import type { Passerby } from '../game/systems/Passerby';

/** A game that is played together, as it is run, shown and told of in a scene. */
export interface GameStage {
  readonly object: Object3D;
  readonly pastime: Pastime & { readonly board: GameBoard | null };
  /** Whoever stands about there, for a bicycle that rings. */
  readonly passersby?: readonly Passerby[];
  setOutlineDistance(distance: number): void;
  /** One simulation step, after that of the pastime. */
  step(dt: number): void;
  /** Shows it all between the last two steps. */
  update(alpha: number, time: number): void;
  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void;
  describe(info: Record<string, number | string | boolean>): void;
  dispose(): void;
}
