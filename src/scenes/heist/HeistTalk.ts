import type { Word, WordBy, WordLine } from '../../data/words';
import type { ShownKid, ShownVictim } from '../../game/entities/Heist/ShownCrew';
import type { Spot } from '../../game/navigation/Spot';
import type { HeistWord } from '../../game/pastimes/heist/HeistCrew';

/** Has somebody call something out, for so many seconds. */
export type Say = (word: Word, seconds: number) => void;

/** So close one hears them, and between two of their words it is quiet for so long, in seconds. */
const HEARD = { kids: 16, victims: 7 } as const;
const LASTS = 2.8;
const QUIET = 3.5;

const KIDS: readonly WordBy[] = ['cu-li', 'be-rom'];
const VICTIMS: readonly WordBy[] = ['me-nay', 'o-lua', 'duong-the'];
const LINES = {
  ...{ lure: 'heist-lure', watch: 'heist-watch', sneak: 'heist-sneak', run: 'heist-run' },
} as const satisfies Readonly<Record<HeistWord, WordLine>>;
const LOST: readonly WordLine[] = ['heist-lost-1', 'heist-lost-2', 'heist-lost-3'];
const FOUND: readonly WordLine[] = ['heist-found-1', 'heist-found-2', 'heist-found-3'];

/** What the children say as they set out, and those with one bare foot: one of them at a time. */
export class HeistTalk {
  readonly #say: Say;
  readonly #player: { readonly position: Spot };
  /** What each of them was saying a step ago: every word is told once. */
  readonly #kids: (string | null)[] = KIDS.map(() => null);
  readonly #victims: (string | null)[] = VICTIMS.map(() => null);
  #quiet = 0;
  /** So long nobody else gives thanks: often several have their sandals back at once. */
  #thanked = 0;

  constructor(say: Say, player: { readonly position: Spot }) {
    this.#say = say;
    this.#player = player;
  }

  /** One step. Whoever `isGone` says nothing: the children first, and then the others. */
  step(
    dt: number,
    kids: readonly ShownKid[],
    victims: readonly ShownVictim[],
    isGone: (index: number) => boolean,
  ): void {
    this.#quiet = Math.max(this.#quiet - dt, 0);
    this.#thanked = Math.max(this.#thanked - dt, 0);
    kids.forEach(({ word, body }, index) => {
      const [who, before] = [KIDS[index], this.#kids[index]];
      this.#kids[index] = word;
      if (!who || !word || word === before || isGone(index)) return;
      // A warning is not kept waiting.
      if (this.#quiet > 0 && word !== 'run') return;
      this.#tell(who, LINES[word], word === 'run' ? 'cross' : 'kind', body, HEARD.kids);
    });
    victims.forEach(({ word, body }, index) => {
      const [who, before] = [VICTIMS[index], this.#victims[index]];
      this.#victims[index] = word;
      if (!who || !word || word === before || isGone(kids.length + index)) return;
      const isLost = word === 'lost';
      const line = (isLost ? LOST : FOUND)[index];
      // Thanks do not wait for a complaint to be over, or nobody would ever hear them.
      if (!line || (isLost ? this.#quiet : this.#thanked) > 0) return;
      this.#tell(who, line, 'kind', body, HEARD.victims);
      if (!isLost) this.#thanked = this.#quiet;
    });
  }

  #tell(who: WordBy, line: WordLine, tone: Word['tone'], { x, z }: Spot, within: number): void {
    const { position } = this.#player;
    if (Math.hypot(position.x - x, position.z - z) > within) return;
    this.#say({ who, line, tone }, LASTS);
    this.#quiet = LASTS + QUIET;
  }
}
