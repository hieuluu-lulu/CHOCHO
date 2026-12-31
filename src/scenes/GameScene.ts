import type { PerspectiveCamera, Scene } from 'three';
import type { QualityPreset } from '../data/settings';
import type { TetSeason } from '../data/tet';
import type { PlayerActions } from '../game/input/PlayerActions';
import type { PhotoFacts } from '../game/photo/PhotoView';
import type { Steps } from '../utils/Works';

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
  /**
   * Makes what could wait until the title was up, step by step. Whatever is needed before its turn
   * is made when it is, so nobody has to finish this.
   */
  leftovers?(): Steps<void>;
  /** Advances simulation state by a fixed step. `actions` is only valid during the call. */
  update(dt: number, actions: PlayerActions): void;
  /** Writes simulation state, interpolated by `alpha`, into the scene graph. */
  interpolate(alpha: number): void;
  /** Whether Escape puts something away in the scene, before it stops the game. */
  readonly holdsEscape?: boolean;
  /**
   * If a picture is to be taken in this frame: poses the scene for it, seen by `camera` in the
   * shape of a picture, and returns what is to be written on it; null if there is none. Call
   * `interpolate` again afterwards.
   */
  expose?(alpha: number): PhotoFacts | null;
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
