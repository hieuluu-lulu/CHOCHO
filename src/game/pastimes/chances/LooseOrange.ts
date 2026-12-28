import { ORANGE_CONFIG as CONFIG } from '../../../data/chances';
import type { Spot } from '../../navigation/Spot';
import type { Lie, Loose, LooseState } from './Loose';

/**
 * An orange that rolls out of a basket: it sets off as `index` of so many, all round, slows down,
 * and turns back from whatever stands there. Simulation only.
 */
export class LooseOrange implements Loose {
  state: LooseState = 'theirs';
  x = 0;
  y = 0;
  z = 0;
  previousX = 0;
  previousY = 0;
  previousZ = 0;
  /** How far it has rolled, in meters, and the way it goes: it turns over as much. */
  rolled = 0;
  yaw = 0;
  readonly #index: number;
  readonly #lie: Lie;
  readonly #random: () => number;
  #waits = 0;
  #speedX = 0;
  #speedZ = 0;

  constructor(index: number, lie: Lie, random: () => number) {
    [this.#index, this.#lie, this.#random] = [index, lie, random];
  }

  escape(from: Spot & { readonly y: number }): void {
    const { count, speed, after } = CONFIG;
    const angle = ((this.#index + this.#random() * 0.7) / count) * Math.PI * 2;
    const fast = speed.least + this.#random() * speed.spread;
    [this.#speedX, this.#speedZ] = [Math.cos(angle) * fast, Math.sin(angle) * fast];
    [this.x, this.y, this.z] = [from.x, from.y, from.z];
    [this.previousX, this.previousY, this.previousZ] = [from.x, from.y, from.z];
    this.#waits = this.#index * after;
    this.rolled = 0;
    this.state = 'moving';
  }

  step(dt: number): void {
    [this.previousX, this.previousY, this.previousZ] = [this.x, this.y, this.z];
    if (this.state !== 'moving') return;
    this.#waits -= dt;
    if (this.#waits > 0) return;
    const { drag, stops, radius } = CONFIG;
    const keep = Math.exp(-drag * dt);
    this.#speedX *= keep;
    this.#speedZ *= keep;
    const speed = Math.hypot(this.#speedX, this.#speedZ);
    if (speed < stops) {
      this.state = 'lying';
      this.y = this.#lie.floorAt(this.x, this.z) + radius;
      return;
    }
    const floor = this.y - radius;
    if (!this.#lie.isFree(this.x + this.#speedX * dt, this.z, radius * 1.6, floor))
      this.#speedX *= -0.6;
    if (!this.#lie.isFree(this.x, this.z + this.#speedZ * dt, radius * 1.6, floor))
      this.#speedZ *= -0.6;
    const [toX, toZ] = [this.x + this.#speedX * dt, this.z + this.#speedZ * dt];
    this.yaw = Math.atan2(-this.#speedX, -this.#speedZ);
    if (!this.#lie.isFree(toX, toZ, radius, floor)) {
      [this.#speedX, this.#speedZ] = [0, 0];
      return;
    }
    this.rolled += speed * dt;
    [this.x, this.z] = [toX, toZ];
    const goal = this.#lie.floorAt(toX, toZ) + radius;
    // It drops out of the basket, and follows the ground.
    this.y = goal < this.y ? Math.max(this.y - 2.4 * dt, goal) : goal;
  }

  pick(): void {
    this.state = 'held';
  }

  vanish(): void {
    this.state = 'gone';
  }
}
