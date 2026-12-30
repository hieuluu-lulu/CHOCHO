import { BIKE_CONFIG } from '../../../data/bikeRace';

const { breath: CONFIG, push: PUSH } = BIKE_CONFIG;

/** How the push off went: a moment too soon, just right, or like everybody else's. */
export type PushOff = 'early' | 'good' | 'plain';

/**
 * What somebody has in their legs: how long they can still sprint, what they get back while they
 * only roll along, and what a push off at the right moment is worth.
 */
export class Breath {
  /** From 1, fresh, down to 0. */
  #left = 1;
  #puffed = false;
  #boost = 0;
  #wobble = 0;
  #sprints = false;

  get left(): number {
    return this.#left;
  }

  /** Whether they are out of it, and have to roll until some has come back. */
  get puffed(): boolean {
    return this.#puffed;
  }

  /** Whether they ride out of the saddle just now. */
  get sprints(): boolean {
    return this.#sprints;
  }

  /** Whether a good push off still carries them. */
  get boosts(): boolean {
    return this.#boost > 0;
  }

  /** How much they still wobble, from 1 to 0. */
  get wobble(): number {
    return this.#wobble / PUSH.wobble;
  }

  reset(): void {
    [this.#left, this.#puffed, this.#boost, this.#wobble] = [1, false, 0, 0];
    this.#sprints = false;
  }

  /** The foot goes down, so long after the flag; less than nothing is before it. */
  pushOff(after: number): PushOff {
    if (after < -PUSH.early) {
      this.#wobble = PUSH.wobble;
      return 'early';
    }
    if (after > PUSH.good) return 'plain';
    this.#boost = PUSH.boost;
    return 'good';
  }

  /** One step, for whoever wants to sprint or not, in the wind or behind somebody's back. */
  step(dt: number, wants: boolean, sheltered: boolean): void {
    this.#wobble = Math.max(this.#wobble - dt, 0);
    const pushed = this.#boost > 0;
    this.#boost = Math.max(this.#boost - dt, 0);
    this.#sprints = pushed || (wants && !this.#puffed && this.#wobble === 0);
    if (pushed) return;
    if (this.#sprints) {
      this.#left -= (dt / CONFIG.lasts) * (sheltered ? CONFIG.draft : 1);
      if (this.#left <= 0) [this.#left, this.#puffed, this.#sprints] = [0, true, false];
      return;
    }
    this.#left = Math.min(this.#left + (dt / CONFIG.returns) * (sheltered ? CONFIG.rest : 1), 1);
    if (this.#left >= CONFIG.again) this.#puffed = false;
  }
}
