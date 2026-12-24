import { FOLK_CONFIG } from '../../../data/folk';

const CONFIG = FOLK_CONFIG.bell;
/** Closer than this to where they are going is there. */
const THERE = 0.03;

/**
 * How somebody gets out of the way and back again: how far they are from where they would be
 * otherwise. They start a moment after they are asked, hurry, stay for as long as somebody is
 * passing, and stroll back.
 */
export class SideStep {
  /** How far they are out of their way, and how fast they are moving at the moment. */
  x = 0;
  z = 0;
  speed = 0;
  /** Where they are heading. */
  toX = 0;
  toZ = 0;
  #delay = 0;
  #stay = 0;

  /** Whether they are out of their way, or about to be. */
  get active(): boolean {
    return this.toX !== 0 || this.toZ !== 0 || this.x !== 0 || this.z !== 0;
  }

  /** Whether they have been asked and are not on their way back yet. */
  get asked(): boolean {
    return this.toX !== 0 || this.toZ !== 0;
  }

  /** Off to there; `delay` is how long it takes them to see why. */
  go(toX: number, toZ: number, delay: number): void {
    if (!this.asked) this.#delay = delay;
    [this.toX, this.toZ] = [toX, toZ];
    this.#stay = CONFIG.stay;
  }

  /** It is not over yet: they stay where they went. */
  keep(): void {
    this.#stay = CONFIG.stay;
  }

  /** One step. `passing` is whether somebody is still in the place they left. */
  step(dt: number, passing: boolean): void {
    this.speed = 0;
    this.#delay -= dt;
    if (this.#delay > 0) return;
    const [dx, dz] = [this.toX - this.x, this.toZ - this.z];
    const left = Math.hypot(dx, dz);
    if (left < THERE) {
      [this.x, this.z] = [this.toX, this.toZ];
      if (!this.asked) return;
      this.#stay -= dt;
      if (this.#stay <= 0 && !passing) this.toX = this.toZ = 0;
      return;
    }
    // On the way back they wait for whoever is there; on the way out there is no time for that.
    if (!this.asked && passing) return;
    const step = Math.min((this.asked ? CONFIG.hurry : CONFIG.back) * dt, left);
    this.speed = step / dt;
    this.x += (dx / left) * step;
    this.z += (dz / left) * step;
  }
}
