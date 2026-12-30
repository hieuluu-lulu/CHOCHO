import { FAIR_FOLK } from '../../../data/fairFolk';
import { createRandom } from '../../../utils/createRandom';

/** What somebody at the fair is doing. */
export type FairAct =
  /** On their feet: nothing but that. */
  | 'walks'
  /** Bends down to put their lantern on the ground, or to pick it up. */
  | 'stoops'
  /** Looks on, and what else one does then. */
  | 'watches'
  | 'laughs'
  | 'claps'
  | 'points'
  | 'chats'
  /** Bites into a cracker, or makes a pinwheel go round. */
  | 'eats'
  | 'plays'
  /** At a stall: points at something, gets it, pays for it, and says thank you. */
  | 'asks'
  | 'gets'
  | 'pays'
  | 'thanks'
  /** At home in the crowd again: hands it down to a child, or is the child. */
  | 'gives'
  | 'begs'
  /** Behind the stall: calls, shows what there is, takes something off it, hands it over, is paid. */
  | 'calls'
  | 'shows'
  | 'picks'
  | 'hands'
  | 'cashes';

/** How often they do what while they look on. */
const LOOKS_ON = ['watches', 'points', 'laughs', 'chats', 'watches', 'claps', 'chats'] as const;
const CHILDREN = ['watches', 'points', 'laughs', 'claps', 'laughs'] as const;
const SELLS = ['calls', 'shows', 'watches', 'calls'] as const;

type Kind = 'seller' | 'watcher' | 'child';
const PASTIMES: Readonly<Record<Kind, readonly FairAct[]>> = {
  seller: SELLS,
  watcher: LOOKS_ON,
  child: CHILDREN,
};

/** What somebody does who has nothing to do: one thing after the other, each for a while. */
export class FairIdler {
  readonly #acts: readonly FairAct[];
  readonly #random: () => number;
  act: FairAct = 'watches';
  /** For how long they have been at it, and how long that takes. */
  since = 0;
  #lasts: number;
  /** For how long they applaud still, and when they begin: nobody claps along on the dot. */
  #claps = 0;
  #delay = 0;

  constructor(kind: Kind, seed: number) {
    this.#acts = PASTIMES[kind];
    this.#random = createRandom(seed * 131 + 7);
    this.#lasts = this.#random() * FAIR_FOLK.acts.least;
  }

  /** Somebody has won, or anh Hiệu has made a joke of it. */
  applaud(): void {
    this.#delay = this.#random() * 0.7;
    this.#claps = FAIR_FOLK.acts.applause * (0.75 + this.#random() * 0.5);
  }

  step(dt: number): void {
    this.since += dt;
    if (this.#claps > 0) {
      this.#delay -= dt;
      if (this.#delay > 0) return;
      if (this.act !== 'claps') this.#begin('claps');
      this.#claps -= dt;
      if (this.#claps <= 0) this.#lasts = 0;
      return;
    }
    if (this.since < this.#lasts) return;
    const { least, spread } = FAIR_FOLK.acts;
    this.#lasts = least + spread * this.#random();
    this.#begin(this.#acts[Math.floor(this.#random() * this.#acts.length)] ?? 'watches');
  }

  #begin(act: FairAct): void {
    if (act !== this.act) this.since = 0;
    this.act = act;
  }
}
