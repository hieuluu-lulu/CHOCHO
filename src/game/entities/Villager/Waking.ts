import { WAKING } from '../../../data/waking';

/** Somebody in bed who can be woken: they sit up, stay so for a while, and lie down again. */
export class Waking {
  #up = 0;
  #stays = 0;

  /** 0 fast asleep, 1 sitting up and listening. */
  get up(): number {
    return this.#up;
  }

  get listens(): boolean {
    return this.#up >= 1;
  }

  /** Somebody shakes them. */
  rouse(): void {
    this.#stays = WAKING.rise + WAKING.stays;
  }

  /** One step; `kept` while somebody talks with them. */
  step(dt: number, kept = false): void {
    this.#stays = kept ? WAKING.stays : Math.max(this.#stays - dt, 0);
    const change = this.#stays > 0 ? dt / WAKING.rise : -dt / WAKING.settle;
    this.#up = Math.min(Math.max(this.#up + change, 0), 1);
  }

  reset(): void {
    this.#up = 0;
    this.#stays = 0;
  }
}
