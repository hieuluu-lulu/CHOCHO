import type { PerspectiveCamera, Scene } from 'three';
import type { PlayerActions } from '../game/input/PlayerActions';

/** Values shown by the debug panel, e.g. player position or speed. */
export type DebugInfo = Readonly<Record<string, number | string | boolean>>;

/** A self-contained world that the game can simulate, draw and tear down. */
export interface GameScene {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Advances simulation state by a fixed step. `actions` is only valid during the call. */
  update(dt: number, actions: PlayerActions): void;
  /** Writes simulation state, interpolated by `alpha`, into the scene graph. */
  interpolate(alpha: number): void;
  /** Reacts to a new viewport aspect ratio (width / height). */
  resize(aspect: number): void;
  /** Moves the player to the safe spawn unconditionally. */
  respawnPlayer(): void;
  /** Starts the visit over, after the player's progress was erased. */
  restart(): void;
  debugInfo(): DebugInfo;
  /** Releases GPU resources created by the scene. Assets stay owned by the AssetManager. */
  dispose(): void;
}
