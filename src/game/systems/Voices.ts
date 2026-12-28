import type { Word } from '../../data/words';

/** Whoever shouts is not cut short by a kind word before this many seconds have passed. */
const HEARD = 1.4;

/**
 * What is called out to the player at the moment, one thing at a time. Somebody who is cross is
 * heard first; what is said meanwhile waits until they are done.
 */
export class Voices {
  #word: Word | null = null;
  #left = 0;
  #next: { readonly word: Word; readonly seconds: number } | null = null;

  /** The same object for as long as it is said. */
  get word(): Word | null {
    return this.#word;
  }

  say(word: Word, seconds: number): void {
    const before = this.#word;
    const interrupts = before?.tone === 'cross' && word.tone !== 'cross' && before.who !== word.who;
    if (interrupts && this.#left > HEARD) {
      this.#next = { word, seconds };
      return;
    }
    this.#word = word;
    this.#left = seconds;
  }

  update(dt: number): void {
    if (!this.#word) return;
    this.#left -= dt;
    if (this.#left > 0) return;
    const next = this.#next;
    this.#next = null;
    this.#word = next?.word ?? null;
    this.#left = next?.seconds ?? 0;
  }

  hush(): void {
    this.#word = this.#next = null;
    this.#left = 0;
  }
}
