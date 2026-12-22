import type { GameStatus } from '../game/GameStatus';

/** Read side of the store, shaped for React's `useSyncExternalStore`. */
export interface GameStatusSource {
  readonly getSnapshot: () => GameStatus;
  readonly subscribe: (listener: () => void) => () => void;
}

export interface GameStore extends GameStatusSource {
  readonly setStatus: (status: GameStatus) => void;
}

/** Carries the game status to the UI. Per-frame simulation state never goes through here. */
export function createGameStore(): GameStore {
  let status: GameStatus = { phase: 'booting' };
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => status,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setStatus: (next) => {
      status = next;
      for (const listener of listeners) listener();
    },
  };
}
