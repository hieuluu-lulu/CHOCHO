/**
 * So much of something in a second, and a little more at once: what is not used is saved up to
 * `burst`. Times are in seconds.
 */
export class Allowance {
  readonly #rate: number;
  readonly #burst: number;
  #left: number;
  #since: number;

  constructor(rate: number, burst: number, now: number) {
    this.#rate = rate;
    this.#burst = burst;
    this.#left = burst;
    this.#since = now;
  }

  /** Takes one. False if there is none left right now. */
  take(now: number): boolean {
    this.#refill(now);
    if (this.#left < 1) return false;
    this.#left -= 1;
    return true;
  }

  /** Whether nothing of it is in use, so that it need not be remembered. */
  isFull(now: number): boolean {
    this.#refill(now);
    return this.#left >= this.#burst;
  }

  #refill(now: number): void {
    this.#left = Math.min(this.#left + Math.max(now - this.#since, 0) * this.#rate, this.#burst);
    this.#since = now;
  }
}
