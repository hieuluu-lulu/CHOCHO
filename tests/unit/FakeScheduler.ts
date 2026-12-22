import type { FrameScheduler } from '../../src/game/GameLoop';

/** Manually driven replacement for requestAnimationFrame. */
export class FakeScheduler implements FrameScheduler {
  readonly #pending = new Map<number, (timestampMs: number) => void>();
  #nextHandle = 1;
  #now = 0;

  get pendingCount(): number {
    return this.#pending.size;
  }

  request(callback: (timestampMs: number) => void): number {
    const handle = this.#nextHandle;
    this.#nextHandle += 1;
    this.#pending.set(handle, callback);
    return handle;
  }

  cancel(handle: number): void {
    this.#pending.delete(handle);
  }

  /** Lets `elapsedMs` pass and runs the frames that were pending. */
  frame(elapsedMs = 1000 / 60): void {
    this.#now += elapsedMs;
    const callbacks = [...this.#pending.values()];
    this.#pending.clear();
    for (const callback of callbacks) callback(this.#now);
  }
}
