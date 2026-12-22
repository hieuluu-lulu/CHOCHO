import { GAME_CONFIG } from './GameConfig';
import type { FrameScheduler } from './GameLoop';

export interface LoadingPacerCallbacks {
  /** The loading bar shows a new value, from 0 to 1. Changes too small to see are left out. */
  onProgress(shown: number): void;
  /** The bar is full and has been seen full. Called once, a moment after `onProgress(1)`. */
  onComplete(): void;
}

/** Smallest change of the bar that is reported: one percent. */
const REPORT_STEP = 0.01;

/**
 * Paces the loading bar. It shows how much of the work is done, but fills no faster than
 * `minDuration` allows, so that it is seen even when nothing has to be fetched. Work that finishes
 * while the bar waits is swept up to, a few times faster, never jumped to; and the full bar stays
 * for a moment before the game is entered, so that it is seen full. Time only passes with
 * animation frames: in a hidden tab the bar waits, and afterwards it carries on from where it was.
 */
export class LoadingPacer {
  readonly #scheduler: FrameScheduler;
  readonly #minDuration: number;
  readonly #callbacks: LoadingPacerCallbacks;
  #handle: number | null = null;
  #active = false;
  #lastTimestampMs: number | null = null;
  /** Seconds of animation frames since the bar started. */
  #elapsed = 0;
  /** Share of the real work that is done. */
  #progress = 0;
  /** What the bar shows. */
  #shown = 0;
  /** Seconds the bar has been full; below zero while it is not. */
  #fullFor = -1;
  /** What was reported last; below zero before the first report. */
  #reported = -1;

  /** `minDuration` is the shortest time from an empty to a full bar, in seconds. */
  constructor(scheduler: FrameScheduler, minDuration: number, callbacks: LoadingPacerCallbacks) {
    this.#scheduler = scheduler;
    this.#minDuration = minDuration;
    this.#callbacks = callbacks;
  }

  /** Whether a bar is being filled: from `begin` until it is full or stopped. */
  get active(): boolean {
    return this.#active;
  }

  /** Starts over with an empty bar. */
  begin(): void {
    this.stop();
    this.#active = true;
    this.#lastTimestampMs = null;
    this.#elapsed = 0;
    this.#progress = 0;
    this.#shown = 0;
    this.#fullFor = -1;
    this.#reported = -1;
    this.#handle = this.#scheduler.request(this.#tick);
  }

  /** Tells how much of the real work is done, from 0 to 1. The bar never goes back. */
  advance(progress: number): void {
    this.#progress = Math.min(Math.max(progress, this.#progress), 1);
  }

  /** Abandons the bar without completing it. */
  stop(): void {
    this.#active = false;
    if (this.#handle === null) return;
    this.#scheduler.cancel(this.#handle);
    this.#handle = null;
  }

  readonly #tick = (timestampMs: number): void => {
    this.#handle = null;
    const delta = (timestampMs - (this.#lastTimestampMs ?? timestampMs)) / 1000;
    this.#lastTimestampMs = timestampMs;
    // A stalled frame counts as a short one, as in the simulation: the bar does not leap.
    const step = Math.min(Math.max(delta, 0), GAME_CONFIG.simulation.maxFrameDelta);
    const { catchUpRate, fullHold } = GAME_CONFIG.loading;

    if (this.#fullFor >= 0) {
      this.#fullFor += step;
      if (this.#fullFor >= fullHold) {
        this.#active = false;
        this.#callbacks.onComplete();
        return;
      }
      this.#handle = this.#scheduler.request(this.#tick);
      return;
    }

    this.#elapsed += step;
    const paced = this.#minDuration > 0 ? this.#elapsed / this.#minDuration : 1;
    const reach =
      this.#minDuration > 0 ? this.#shown + (step * catchUpRate) / this.#minDuration : 1;
    const shown = Math.min(this.#progress, paced, reach);
    this.#shown = shown;

    if (shown >= 1) {
      this.#fullFor = 0;
      this.#reported = 1;
      this.#callbacks.onProgress(1);
    } else if (shown - this.#reported >= REPORT_STEP) {
      this.#reported = shown;
      this.#callbacks.onProgress(shown);
    }
    this.#handle = this.#scheduler.request(this.#tick);
  };
}
