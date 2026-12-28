import type { Kid } from '../pastimes/football/Kid';
import type { SchoolPlan } from './SchoolPlan';

const FAST = { runner: 3.1, chaser: 3.45 } as const;
/** Got you! From this close; and then they count, for so long. */
const TOUCH = 0.62;
const COUNT = 1.7;
/** Whoever runs looks so far ahead along the circle. */
const AHEAD = 0.75;

/** Đuổi bắt: round and round after each other; whoever is touched is it. */
export class ChaseGame {
  readonly #place: SchoolPlan['games']['chase'];
  /** Which of the two is it, and for how long they still stand and count. */
  #it = 0;
  #counts = COUNT;
  #way: 1 | -1 = 1;

  constructor(place: SchoolPlan['games']['chase']) {
    this.#place = place;
  }

  get it(): number {
    return this.#it;
  }

  /** Whether whoever is it stands with both hands before their eyes. */
  get counting(): boolean {
    return this.#counts > 0;
  }

  reset(): void {
    [this.#it, this.#counts, this.#way] = [0, COUNT, 1];
  }

  step(dt: number, one: Kid, other: Kid): void {
    const [chaser, runner] = this.#it === 0 ? [one, other] : [other, one];
    this.#counts = Math.max(this.#counts - dt, 0);
    this.#flee(runner, dt);
    if (this.#counts > 0) {
      chaser.speed = 0;
      return;
    }
    // Across the circle, where that is shorter.
    chaser.runTo(runner.x, runner.z, FAST.chaser, dt);
    if (chaser.awayFrom(runner.x, runner.z) > TOUCH) return;
    this.#it = 1 - this.#it;
    this.#counts = COUNT;
    this.#way = this.#way === 1 ? -1 : 1;
  }

  #flee(runner: Kid, dt: number): void {
    const { x, z, radius } = this.#place;
    const angle = Math.atan2(runner.x - x, runner.z - z) + this.#way * AHEAD;
    runner.runTo(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius, FAST.runner, dt);
  }
}
