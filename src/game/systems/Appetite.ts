import { APPETITE_CONFIG as CONFIG } from '../../data/appetite';

export type Rumble = 'hungry' | 'starving';

/**
 * How full the player's belly is: it empties as the day goes on, faster for whoever runs, says so
 * when there is little left, and again and again once there is nothing. Simulation only.
 */
export class Appetite {
  readonly #onRumble: (what: Rumble) => void;
  #fullness = 1;
  #untilRumble = 0;

  constructor(onRumble: (what: Rumble) => void) {
    this.#onRumble = onRumble;
  }

  /** From 0 to 1. */
  get fullness(): number {
    return this.#fullness;
  }

  get hungry(): boolean {
    return this.#fullness < CONFIG.hungry;
  }

  /** With nothing left nobody runs. */
  get starving(): boolean {
    return this.#fullness <= 0;
  }

  /** One step; `speed` is that of the player's own legs or pedals. */
  update(dt: number, speed: number): void {
    const { lasts, running, hungry, again } = CONFIG;
    const before = this.#fullness;
    const times = speed > running.from ? running.times : 1;
    this.#fullness = Math.max(before - (dt / lasts) * times, 0);
    if (before >= hungry && this.hungry) this.#onRumble('hungry');
    this.#untilRumble = Math.max(this.#untilRumble - dt, 0);
    if (!this.starving || this.#untilRumble > 0) return;
    this.#untilRumble = again;
    this.#onRumble('starving');
  }

  /** So much of a full belly has been eaten. */
  feed(share: number): void {
    this.#fullness = Math.min(this.#fullness + share, 1);
    this.#untilRumble = 0;
  }

  /** After a night's sleep there was breakfast. */
  wake(): void {
    this.#fullness = Math.max(this.#fullness, CONFIG.morning);
  }

  reset(): void {
    this.#fullness = 1;
    this.#untilRumble = 0;
  }
}
