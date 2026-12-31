import type { Spot } from '../../navigation/Spot';

/** A step of the way is remembered every so many meters, and so many of them. */
const APART = 0.7;
const MOST = 500;
/** This close to one of them it is as good as there. */
const NEAR = 0.45;
/** Whoever has cut a corner may have passed so many of them. */
const PASSED = 6;

/**
 * The way that somebody has come, from their own yard to where they are: an animal that is let go of
 * somewhere in the village goes back the same way. Going round in a circle does not make it longer.
 */
export class WayBack {
  readonly #xs = new Float32Array(MOST);
  readonly #zs = new Float32Array(MOST);
  /** Whether one can go straight to a spot from where that animal is. */
  readonly #isOpen: (spot: Spot) => boolean;
  readonly #spot = { x: 0, z: 0 };
  #count = 0;

  constructor(isOpen: (spot: Spot) => boolean) {
    this.#isOpen = isOpen;
  }

  /** From here it knows its way anyway. */
  startAt({ x, z }: Spot): void {
    [this.#xs[0], this.#zs[0], this.#count] = [x, z, 1];
  }

  /** Somebody has come to a spot. */
  note({ x, z }: Spot): void {
    for (let index = 0; index < this.#count; index += 1)
      if (this.#awayFrom(index, x, z) < APART) {
        // It has been here before: whatever came since was a detour.
        this.#count = index + 1;
        return;
      }
    // Too far away to remember all of it: every other step will do for the first half.
    if (this.#count === MOST) this.#thin();
    [this.#xs[this.#count], this.#zs[this.#count]] = [x, z];
    this.#count += 1;
  }

  /** Writes down where to go next from a spot on the way back; false for somebody who is lost. */
  next({ x, z }: Spot, to: { x: number; z: number }): boolean {
    this.#skip(x, z);
    while (this.#count > 1 && this.#awayFrom(this.#count - 1, x, z) < NEAR) this.#count -= 1;
    const last = this.#count - 1;
    if (last < 0) return false;
    [to.x, to.z] = [this.#xs[last] ?? x, this.#zs[last] ?? z];
    return true;
  }

  /** Forgets those that are behind it: one before them is closer by now. */
  #skip(x: number, z: number): void {
    const last = this.#count - 1;
    let least = this.#awayFrom(last, x, z);
    for (let index = last - 1; index >= Math.max(last - PASSED, 0); index -= 1) {
      const away = this.#awayFrom(index, x, z);
      if (away >= least) continue;
      [this.#spot.x, this.#spot.z] = [this.#xs[index] ?? x, this.#zs[index] ?? z];
      if (this.#isOpen(this.#spot)) [least, this.#count] = [away, index + 1];
    }
  }

  #awayFrom(index: number, x: number, z: number): number {
    return Math.hypot((this.#xs[index] ?? 0) - x, (this.#zs[index] ?? 0) - z);
  }

  #thin(): void {
    let kept = 0;
    for (let index = 0; index < this.#count; index += 1) {
      if (index < MOST / 2 && index % 2 === 1) continue;
      [this.#xs[kept], this.#zs[kept]] = [this.#xs[index] ?? 0, this.#zs[index] ?? 0];
      kept += 1;
    }
    this.#count = kept;
  }
}
