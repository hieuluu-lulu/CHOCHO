import { type HeistPlayer, type HeistState } from '../../../../shared/sandalHeist';
import { HEIST_CONFIG as CONFIG, type HeistLine } from '../../../data/heist';
import type { PastimeEvent } from '../Pastime';

export interface TidingsSources {
  readonly nameOf: (who: number) => string;
  readonly emit: (event: PastimeEvent) => void;
}

const playerOf = ({ players }: HeistState, who: number | null): HeistPlayer | null =>
  players.find((player) => player.who === who) ?? null;

/** What has just happened in a round, as the player hears of it; told for a moment. */
export class HeistTidings {
  readonly #sources: TidingsSources;
  #note: HeistLine | null = null;
  #subject: string | null = null;
  #left = 0;

  constructor(sources: TidingsSources) {
    this.#sources = sources;
  }

  /** What is told, and about whom; null while there is nothing new. */
  get note(): HeistLine | null {
    return this.#note;
  }

  get subject(): string | null {
    return this.#subject;
  }

  step(dt: number): void {
    this.#left -= dt;
    if (this.#left <= 0) this.forget();
  }

  forget(): void {
    [this.#note, this.#subject, this.#left] = [null, null, 0];
  }

  /** Compares how the game stands with how it stood, for whoever has the number `self`. */
  hear(state: HeistState, before: HeistState, self: number): void {
    if (state.phase !== before.phase) this.#turnOver(state, before, self);
    if (state.phase !== 'heist' || before.phase !== 'heist') return;
    const role = playerOf(state, self)?.role;
    if (role === undefined || role === 'waits') return;
    const is = (deed: 'whistles' | 'bolts' | 'alarms' | 'bites'): number | null =>
      state[deed].count > before[deed].count ? state[deed].by : null;
    const [whistler, bolter] = [is('whistles'), is('bolts')];
    const [seen, bitten] = [is('alarms'), is('bites')];
    // Of two things in one breath the second counts for more.
    if (whistler === self) this.#tell('whistled');
    else if (whistler !== null && role === 'sneaks') this.#tell('warned', whistler);
    this.#hearOfBasket(state, before, self);
    if (seen !== null && seen !== self) this.#tell('spotted', seen);
    if (bolter !== null) this.#tell('bolted');
    if (bitten === self) this.#tell('bitten');
    else if (bitten !== null) this.#tell('gotOne', bitten);
  }

  #tell(note: HeistLine, whom: number | null = null): void {
    [this.#note, this.#left] = [note, CONFIG.note];
    this.#subject = whom === null ? null : this.#sources.nameOf(whom);
  }

  /** Whose arms are empty now has brought something, if there is more in the basket. */
  #hearOfBasket(state: HeistState, before: HeistState, self: number): void {
    if (state.basket.length <= before.basket.length) return;
    const bringer = before.players.find(({ load }) =>
      load.some((pair) => state.basket.includes(pair)),
    );
    if (!bringer) return;
    if (bringer.who === self) {
      this.#tell('dropped');
      this.#sources.emit('unload');
    } else this.#tell('brought', bringer.who);
  }

  #turnOver(state: HeistState, before: HeistState, self: number): void {
    const { emit } = this.#sources;
    if (state.phase !== 'heist') this.forget();
    const role = playerOf(before, self)?.role;
    const played = role !== undefined && role !== 'waits' && role !== 'ready';
    if (state.phase === 'heist') {
      if (played) emit('begin');
      return;
    }
    if (before.phase !== 'heist' || !played || state.ending === 'broken-off') return;
    // The last pair is in the basket: it was somebody's who has just put it there.
    if (state.ending === 'full' && (playerOf(before, self)?.load.length ?? 0) > 0) emit('unload');
    emit(state.ending === 'full' ? 'won' : 'lost');
    emit('done');
  }
}
