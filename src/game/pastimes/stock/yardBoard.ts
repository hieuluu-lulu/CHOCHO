import { STOCK_IDS, type StockId } from '../../../data/livestock';
import type { Livestock } from '../../systems/Livestock';
import { livesIn, type Yard, type YardBoard } from './yardDeeds';

/** How finely it is told how worn out a pig is. */
const STEPS = 10;

/**
 * What the HUD tells of the yard in which the player stands; the same object until something about
 * it changes, so that nothing is drawn again that says the same.
 */
export class YardNotice {
  readonly #livestock: Livestock;
  #board: YardBoard | null = null;
  /** What it was made from. */
  #yard: Yard | null = null;
  #look: object | null = null;
  #cage: object | null = null;
  #tired: number | null = null;

  constructor(livestock: Livestock) {
    this.#livestock = livestock;
  }

  /** `out`: whether one of the player's own pigs has broken out. */
  of(yard: Yard | null, out: boolean): YardBoard | null {
    if (!yard) {
      this.#yard = this.#board = null;
      return null;
    }
    const { barn, host } = yard;
    const { cage, look } = this.#livestock;
    const seen = host ? barn.look : look;
    const tired = out && !host ? Math.round(barn.pig.tired * STEPS) / STEPS : null;
    const same = yard === this.#yard && seen === this.#look;
    if (same && cage === this.#cage && tired === this.#tired && this.#board) return this.#board;
    [this.#yard, this.#look, this.#cage, this.#tired] = [yard, seen, cage, tired];
    const { broodNights } = this.#livestock;
    this.#board = {
      host: host?.name ?? null,
      pens: STOCK_IDS.map((id) => {
        const { animals, fed, eggs } = seen.pens[id];
        return {
          ...{ id, eggs, room: animals.length },
          count: animals.filter((animal) => animal !== null).length,
          hungry: !fed && livesIn(seen, id),
          nights: host ? null : this.#nights(id, animals.length),
        };
      }),
      brood: host || broodNights === 0 ? null : { eggs: seen.brood, nights: broodNights },
      clean: seen.clean,
      ...{ cage, tired },
    };
    return this.#board;
  }

  /** So many nights until the next of a kind is grown; null once all of them are. */
  #nights(id: StockId, places: number): number | null {
    let least = Infinity;
    for (let slot = 0; slot < places; slot += 1) {
      const left = this.#livestock.nightsLeft(id, slot);
      if (left > 0) least = Math.min(least, left);
    }
    return Number.isFinite(least) ? least : null;
  }
}
