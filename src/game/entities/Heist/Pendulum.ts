import { Vector3 } from 'three';

const GRAVITY = 9.8;
/** So much of its swing is left after a second, and no step is longer than this. */
const LEFT = 0.12;
const STEP = 1 / 60;
/** At its highest it hangs at least so far below the tip, of the length of the string. */
const LEAST = 0.45;

/** Something on a string: it hangs from a tip that goes about, and is always a little behind it. */
export class Pendulum {
  readonly bob = new Vector3();
  readonly #before = new Vector3();
  readonly #length: number;
  readonly #tip = new Vector3();
  readonly #from = new Vector3();
  readonly #hangs = new Vector3();
  #rests = true;

  constructor(length: number) {
    this.#length = length;
  }

  /** It hangs still, wherever the tip is next. */
  still(): void {
    this.#rests = true;
  }

  /** How fast it swings, in meters per second, to the side `x` and `z`. */
  speed(out: Vector3): Vector3 {
    return out.subVectors(this.bob, this.#before).multiplyScalar(1 / STEP);
  }

  update(dt: number, tip: Vector3): void {
    if (this.#rests) {
      this.#rests = false;
      this.#tip.copy(tip);
      this.bob.copy(tip).y -= this.#length;
      this.#before.copy(this.bob);
      return;
    }
    const steps = Math.min(Math.max(Math.round(dt / STEP), 1), 6);
    if (dt <= 0) return;
    const keeps = LEFT ** STEP;
    this.#from.copy(this.#tip);
    for (let step = 1; step <= steps; step += 1) {
      this.#tip.lerpVectors(this.#from, tip, step / steps);
      const { x, y, z } = this.bob;
      this.bob.x += (x - this.#before.x) * keeps;
      this.bob.y += (y - this.#before.y) * keeps - GRAVITY * STEP * STEP;
      this.bob.z += (z - this.#before.z) * keeps;
      this.#before.set(x, y, z);
      // The string neither stretches nor gives.
      this.#hangs.subVectors(this.bob, this.#tip);
      // Nor does it go over the top, however wildly somebody waves it.
      this.#hangs.y = Math.min(this.#hangs.y, -LEAST * this.#length);
      this.#hangs.setLength(this.#length);
      this.bob.addVectors(this.#tip, this.#hangs);
    }
  }
}
