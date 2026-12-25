import type { GameSettings, QualityLevel } from '../data/settings';
import { NO_COMPASS, type CompassView } from '../game/CompassView';
import { EMPTY_HUD, type GameplayHud } from '../game/GameplayHud';
import type { GameStatus } from '../game/GameStatus';
import type { ProgressView } from '../game/ProgressView';
import type { CompanyView } from '../net/CompanyView';

/** Read side of a store, shaped for React's `useSyncExternalStore`. */
export interface ValueSource<T> {
  readonly getSnapshot: () => T;
  readonly subscribe: (listener: () => void) => () => void;
}

export type GameStatusSource = ValueSource<GameStatus>;
export type GameplayHudSource = ValueSource<GameplayHud>;
export type CompassSource = ValueSource<CompassView>;
/** The progress is its own source: it exists without a scene, and the journal reads it. */
export type ProgressSource = ValueSource<ProgressView>;
/** Who plays along, if anybody. */
export type CompanySource = ValueSource<CompanyView>;
export type SettingsSource = ValueSource<GameSettings>;
/** What the player is called; empty until they have been asked. */
export type NameSource = ValueSource<string>;
/** The level of quality in use, which may be one that `auto` chose. */
export type QualitySource = ValueSource<QualityLevel>;

export interface GameStore extends GameStatusSource {
  readonly setStatus: (status: GameStatus) => void;
}

export interface HudStore extends GameplayHudSource {
  readonly setHud: (hud: GameplayHud) => void;
}

export interface CompassStore extends CompassSource {
  readonly setCompass: (compass: CompassView) => void;
}

/** A value that others can read and listen to. */
export function createValueStore<T>(
  initial: T,
): ValueSource<T> & { readonly set: (value: T) => void } {
  let value = initial;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => value,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      value = next;
      for (const listener of listeners) listener();
    },
  };
}

/** Carries the game status to the UI. Per-frame simulation state never goes through here. */
export function createGameStore(): GameStore {
  const { set, ...source } = createValueStore<GameStatus>({ phase: 'booting' });
  return { ...source, setStatus: set };
}

/**
 * Carries what the HUD shows of the play to the UI: points, prompts, chases and their outcomes.
 * The game publishes only when one of them changes, never per frame.
 */
export function createHudStore(): HudStore {
  const { set, ...source } = createValueStore<GameplayHud>(EMPTY_HUD);
  return { ...source, setHud: set };
}

/**
 * Carries what the compass shows to the UI. It is apart from the HUD's store because it changes
 * while the camera turns: only the compass listens to it, and the rest of the HUD stays as it is.
 */
export function createCompassStore(): CompassStore {
  const { set, ...source } = createValueStore<CompassView>(NO_COMPASS);
  return { ...source, setCompass: set };
}
