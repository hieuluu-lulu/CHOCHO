import type { BikeState } from '../../../../shared/bikeRace';

/** So far may the clock of this window be off what it is told before it is set right. */
const DRIFT = 1.2;

/**
 * The time of the race in this window: less than nothing until the flag falls, by the seconds that
 * are left of the wait, and from then on without a break, whenever the news of it comes in.
 */
export class RaceClock {
  #time = -Infinity;
  #round = -1;
  #told: BikeState | null = null;

  /** Seconds since the flag; -Infinity while there is no race to wait for. */
  get time(): number {
    return this.#time;
  }

  step(dt: number, state: BikeState | null, left: number): void {
    const news = state !== this.#told;
    this.#told = state;
    if (!state || state.phase === 'gather' || state.phase === 'podium') {
      this.#time = -Infinity;
      return;
    }
    const begins = state.round !== this.#round || this.#time === -Infinity;
    this.#round = state.round;
    if (state.phase === 'ready') {
      // Once it has run out nobody waits for word that it has.
      if (begins || left > 0) this.#time = -left;
      else this.#time = Math.max(this.#time, 0) + dt;
      return;
    }
    this.#time = begins ? state.second : Math.max(this.#time, 0) + dt;
    if (news && Math.abs(this.#time - state.second) > DRIFT) this.#time = state.second;
  }

  /** How far the second has got that was told last; a little beyond it, if the next one is late. */
  shareOf({ phase, second }: BikeState): number {
    if (phase !== 'race' && phase !== 'ready') return 0;
    return Math.min(Math.max(this.#time - second, 0), 1.5);
  }
}
