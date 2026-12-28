import { GUISES, HIDE_CONFIG as CONFIG } from '../../../data/hiding';

/** Whom the player passes themselves off as: put on, changed, and lost by whoever runs. */
export class OwnGuise {
  /** By its number in `GUISES`, from 1 on; 0 while they are only themselves. */
  worn = 0;
  /** What they have picked last: the next time it is put on again. */
  #picked: number;
  #rest = 0;
  /** For so long whoever has dressed up on the run may still come to a walk. */
  #grace = 0;

  constructor(first: number) {
    this.#picked = 1 + (Math.max(first, 0) % GUISES.length);
  }

  /** Whether they can dress up now: not right after having been seen through. */
  get ready(): boolean {
    return this.worn === 0 && this.#rest <= 0;
  }

  putOn(): boolean {
    if (!this.ready) return false;
    this.worn = this.#picked;
    this.#grace = CONFIG.grace;
    return true;
  }

  /** Somebody else, who may be less conspicuous here. */
  change(): boolean {
    if (this.worn === 0) return false;
    this.#picked = 1 + (this.#picked % GUISES.length);
    this.worn = this.#picked;
    return true;
  }

  /** Off with it. Returns whether there was anything to take off. */
  takeOff(): boolean {
    if (this.worn === 0) return false;
    this.worn = 0;
    this.#rest = CONFIG.undone;
    return true;
  }

  /** One step. Returns whether they have given themselves away in it: nobody runs at a market. */
  step(dt: number, speed: number, grounded: boolean): boolean {
    this.#rest = Math.max(this.#rest - dt, 0);
    this.#grace = Math.max(this.#grace - dt, 0);
    if (this.#grace > 0) return false;
    return (speed > CONFIG.hurry || !grounded) && this.takeOff();
  }
}
