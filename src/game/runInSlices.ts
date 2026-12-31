import type { Steps } from '../utils/Works';
import { GAME_CONFIG } from './GameConfig';

export interface SliceOptions {
  /** Aborted, the work stops where it is; whatever it has begun is told to clear up. */
  readonly signal: AbortSignal;
  /** Resolves when it is the turn of the work again. */
  readonly breathe: () => Promise<void>;
  /** Told how much is done, from 0 to 1, whenever others get their turn. */
  readonly onProgress?: (share: number) => void;
}

/**
 * Does a long piece of work a few milliseconds at a time, so that the browser can draw and listen
 * in between. Resolves to what comes out of it, or to null if it was aborted; rejects if it fails.
 */
export async function runInSlices<T>(
  steps: Steps<T>,
  { signal, breathe, onProgress }: SliceOptions,
): Promise<T | null> {
  const done: { value: T | null } = { value: null };
  const whole = (function* () {
    done.value = yield* steps;
  })();
  let until = performance.now() + GAME_CONFIG.loading.slice;
  // Leaving this loop early ends the steps as well, and whoever wrote them can tell by `finally`.
  for (const share of whole) {
    if (performance.now() < until) continue;
    onProgress?.(share);
    await breathe();
    if (signal.aborted) return null;
    until = performance.now() + GAME_CONFIG.loading.slice;
  }
  return done.value;
}

/** Lets the browser do whatever is waiting, and goes on at once: also in a hidden tab. */
export const nextTask = (): Promise<void> =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

/** Waits until nothing else is to be done, but not for ever: a slow device is never idle. */
export const idleMoment = (): Promise<void> =>
  new Promise((resolve) => {
    const go = (): void => {
      resolve();
    };
    // Safari does not say when it is idle.
    if (typeof requestIdleCallback === 'function')
      requestIdleCallback(go, { timeout: GAME_CONFIG.loading.patience.turn });
    else setTimeout(go, GAME_CONFIG.loading.patience.turn);
  });
