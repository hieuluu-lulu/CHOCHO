import type { PerspectiveCamera, Scene } from 'three';
import type { QualityPreset } from '../data/settings';
import type { TetSeason } from '../data/tet';
import type { PlayerActions } from '../game/input/PlayerActions';

/** Values shown by the debug panel, e.g. player position or speed. */
export type DebugInfo = Readonly<Record<string, number | string | boolean>>;

/**
 * How a scene is shown. `title`: the world idles behind the main menu, seen by a camera of its
 * own; nobody plays, and nothing that happens counts. `play`: the game.
 */
export type SceneView = 'title' | 'play';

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
  /** Switches between the world behind the title and the game. A scene starts out in `play`. */
  present(view: SceneView): void;
  /** Applies what of a level of quality is the scene's to apply, e.g. its shadows. */
  setQuality(quality: QualityPreset): void;
  /** Puts up everything for Tết, or takes it down again. */
  setTet(season: TetSeason): void;
  debugInfo(): DebugInfo;
  /** Releases GPU resources created by the scene. Assets stay owned by the AssetManager. */
  dispose(): void;
}
