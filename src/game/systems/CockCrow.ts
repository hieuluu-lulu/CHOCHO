import { DAY_LENGTH } from '../../data/day';
import { COCK_CROW } from '../../data/evening';
import { createRandom } from '../../utils/createRandom';
import type { Spot } from '../navigation/Spot';

interface Crow {
  /** When, in seconds since the sunrise of the day before. */
  readonly at: number;
  /** Which of them, counted from whoever listens: 0 is the nearest. */
  readonly rank: number;
}

const SEED = 419;

/**
 * Gà gáy sáng: while it is still dark the nearest cock begins, another one answers, and then more
 * and more of them until the sun is up. It is the same every morning; whose turn it is goes by how
 * far away they are, so that it is heard wherever one stands in the village.
 */
export class CockCrow {
  readonly #cocks: readonly Spot[];
  readonly #morning: readonly Crow[];
  #last: number | null = null;

  constructor(cocks: readonly Spot[]) {
    this.#cocks = cocks;
    this.#morning = createMorning(cocks.length);
  }

  /** One step at an hour, seconds since sunrise; calls `crow` with the number of each that does. */
  step(hour: number, listener: Spot, crow: (cock: number) => void): void {
    const now = hour < DAY_LENGTH / 2 ? hour + DAY_LENGTH : hour;
    const last = this.#last;
    this.#last = now;
    // Whoever has slept through it, or whose clock was put forward, does not hear it all at once.
    if (last === null || now <= last || now - last > COCK_CROW.leap) return;
    if (now < COCK_CROW.from || last > COCK_CROW.until) return;
    for (const { at, rank } of this.#morning)
      if (at > last && at <= now) crow(this.#nth(rank, listener));
  }

  #nth(rank: number, { x, z }: Spot): number {
    const away = (cock: Spot): number => Math.hypot(cock.x - x, cock.z - z);
    const order = this.#cocks
      .map((cock, index) => ({ index, away: away(cock) }))
      .sort((one, other) => one.away - other.away);
    return order[rank]?.index ?? 0;
  }
}

/** Far apart at first, closest together just before sunrise, and fewer again after it. */
function createMorning(cocks: number): readonly Crow[] {
  if (cocks === 0) return [];
  const { from, until, sparse, dense } = COCK_CROW;
  const random = createRandom(SEED);
  const crows: Crow[] = [];
  let rank = 0;
  for (let at = from + 1; at < until;) {
    crows.push({ at, rank });
    const height = Math.max(1 - Math.abs(at - DAY_LENGTH + 8) / (DAY_LENGTH - from), 0);
    at += (sparse + (dense - sparse) * height) * (0.75 + random() * 0.5);
    // Somebody else answers, if there is anybody else.
    const others = Math.min(cocks, COCK_CROW.choir) - 1;
    const next = Math.floor(random() * others);
    rank = others > 0 ? (next < rank ? next : next + 1) : 0;
  }
  return crows;
}
