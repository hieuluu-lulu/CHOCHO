import { GAME_CONFIG } from './GameConfig';

export interface FrameScheduler {
  request(callback: (timestampMs: number) => void): number;
  cancel(handle: number): void;
}

export interface GameLoopCallbacks {
  /** Advances the simulation by exactly `dt` seconds. */
  update(dt: number): void;
  /**
   * Draws a frame; `alpha` in [0, 1) is the progress towards the next simulation step, and
   * `frameSeconds` the time since the frame before, 0 for the first one after a stop.
   */
  render(alpha: number, frameSeconds: number): void;
  /** Called once if a callback throws. The loop is already stopped at that point. */
  onError(error: unknown): void;
}

/** Fixed-step simulation loop with an accumulator, driven by an injected frame scheduler. */
export class GameLoop {
  readonly #scheduler: FrameScheduler;
  readonly #callbacks: GameLoopCallbacks;
  #running = false;
  #handle: number | null = null;
  #lastTimestampMs: number | null = null;
  #accumulator = 0;

  constructor(scheduler: FrameScheduler, callbacks: GameLoopCallbacks) {
    this.#scheduler = scheduler;
    this.#callbacks = callbacks;
  }

  get running(): boolean {
    return this.#running;
  }

  start(): void {
    if (this.#running) return;
    this.#running = true;
    // Forget the previous timestamp so time spent stopped is never simulated.
    this.#lastTimestampMs = null;
    this.#schedule();
  }

  stop(): void {
    this.#running = false;
    if (this.#handle !== null) {
      this.#scheduler.cancel(this.#handle);
      this.#handle = null;
    }
  }

  /** Requests the next frame unless one is already pending. */
  #schedule(): void {
    this.#handle ??= this.#scheduler.request(this.#tick);
  }

  readonly #tick = (timestampMs: number): void => {
    this.#handle = null;
    try {
      this.#advance(timestampMs);
    } catch (error) {
      this.stop();
      this.#callbacks.onError(error);
      return;
    }
    // A callback may have stopped the loop.
    if (this.#running) this.#schedule();
  };

  #advance(timestampMs: number): void {
    const { fixedStep, maxCatchUpSteps, maxFrameDelta } = GAME_CONFIG.simulation;
    const elapsed = (timestampMs - (this.#lastTimestampMs ?? timestampMs)) / 1000;
    this.#lastTimestampMs = timestampMs;
    this.#accumulator += Math.min(Math.max(elapsed, 0), maxFrameDelta);

    let steps = 0;
    while (this.#accumulator >= fixedStep && steps < maxCatchUpSteps) {
      this.#callbacks.update(fixedStep);
      this.#accumulator -= fixedStep;
      steps += 1;
      if (!this.#running) return;
    }
    // Still behind after the cap: drop whole steps instead of spiralling.
    this.#accumulator %= fixedStep;

    this.#callbacks.render(this.#accumulator / fixedStep, Math.max(elapsed, 0));
  }
}
