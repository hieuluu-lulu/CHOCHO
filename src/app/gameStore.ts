import { EMPTY_HUD, type GameplayHud } from '../game/GameplayHud';
import type { GameStatus } from '../game/GameStatus';
import type { ProgressView } from '../game/ProgressView';

/** Read side of a store, shaped for React's `useSyncExternalStore`. */
export interface ValueSource<T> {
  readonly getSnapshot: () => T;
  readonly subscribe: (listener: () => void) => () => void;
}

export type GameStatusSource = ValueSource<GameStatus>;
export type GameplayHudSource = ValueSource<GameplayHud>;
/** The progress is its own source: it exists without a scene, and the journal reads it. */
export type ProgressSource = ValueSource<ProgressView>;

export interface GameStore extends GameStatusSource {
  readonly setStatus: (status: GameStatus) => void;
}

export interface HudStore extends GameplayHudSource {
  readonly setHud: (hud: GameplayHud) => void;
}

function createValueStore<T>(initial: T): ValueSource<T> & { readonly set: (value: T) => void } {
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
