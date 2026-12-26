import { MANDARIN_CONFIG } from '../../../data/mandarin';
import type { Hush } from '../../systems/Hush';
import { stoolOf, type BoardPlace, type Stool } from './boardPlan';
import type { Side } from './rules';

const { think, whim } = MANDARIN_CONFIG;

/**
 * Whoever sits by the board all day: they play with whoever has nobody else to play with, and look
 * on while two others do. At night they are in bed, once nobody sees them go.
 */
export class BoardKeeper {
  readonly #place: BoardPlace;
  readonly #hush: Pick<Hush, 'asleep' | 'sees'>;
  readonly #random: () => number;
  #here = true;
  #side: Side | null = 1;
  /** Seconds until they have made up their mind; null while they have nothing to think about. */
  #thinking: number | null = null;
  #whim: number = whim.first;

  constructor(place: BoardPlace, hush: Pick<Hush, 'asleep' | 'sees'>, random: () => number) {
    this.#place = place;
    this.#hush = hush;
    this.#random = random;
  }

  /** Whether they are by the board, and whether they would begin a game: not at bedtime. */
  get here(): boolean {
    return this.#here;
  }

  get willing(): boolean {
    return this.#here && !this.#hush.asleep;
  }

  /** On which side of the board they sit; null while they only look on. */
  get side(): Side | null {
    return this.#side;
  }

  get stool(): Stool {
    return stoolOf(this.#side);
  }

  /** How far off they may be about a move, in stones. */
  get whim(): number {
    return this.#whim;
  }

  /** Sits down where there is room; `wanted` while a game goes on that needs them. */
  attend(side: Side | null, wanted: boolean): void {
    this.#side = side;
    const { x, z } = this.stool;
    const stays = wanted || !this.#hush.asleep;
    if (stays === this.#here) return;
    if (!this.#hush.sees(this.#place.x + x, this.#place.z + z)) this.#here = stays;
  }

  /** One step of thinking about a move. Returns whether they have thought of one. */
  ponder(dt: number): boolean {
    this.#thinking ??= think.least + this.#random() * think.spread;
    this.#thinking -= dt;
    if (this.#thinking > 0) return false;
    this.#thinking = null;
    return true;
  }

  /** There is nothing to think about, or somebody else does it. */
  rest(): void {
    this.#thinking = null;
  }

  /** A game with them is over: they have won it, or lost it. */
  learn(won: boolean): void {
    const next = this.#whim + (won ? whim.easier : -whim.harder);
    this.#whim = Math.min(Math.max(next, whim.least), whim.most);
  }
}
