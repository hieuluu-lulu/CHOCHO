import type { Scolder } from './scolding';

/**
 * What people call out to the player in passing, with no talk beginning: who says it, and which of
 * the lines it is. The words themselves are the UI's.
 */

/**
 * Whoever speaks: somebody who tells the player off, the novice, whoever sells, the player's own
 * belly, or they themselves.
 */
export type WordBy = Scolder | 'tieu' | 'hang' | 'belly' | 'self';

export type WordLine =
  /** Told off: for a field, for mischief, once more, for the last time; and by mother, at home. */
  | ('greens' | 'rice' | 'tea' | 'sandal' | 'crash' | 'bell' | 'dog' | 'hens' | 'herd')
  | ('again' | 'enough' | 'told' | 'forgiven' | 'pardoned')
  /** Hunger, and dinner: on the table, or kept under a cover for whoever comes late. */
  | ('hungry' | 'starving' | 'dinner' | 'kept')
  /** The pagoda's court has been swept. */
  | 'swept'
  /** A hat flies off, and is brought back; oranges roll away, and are gathered. */
  | ('hat' | 'hat-back' | 'oranges' | 'oranges-back')
  /** Tàu hũ đây! */
  | ('tofu' | 'tofu-eaten')
  /** Dark clouds, a call to everybody to run, the rain, a clap right overhead, and a rainbow. */
  | ('clouds' | 'storm' | 'rain' | 'thunder' | 'rainbow');

export interface Word {
  readonly who: WordBy;
  readonly line: WordLine;
  /** How it is said: shouted, kindly, or to oneself. */
  readonly tone: 'cross' | 'kind' | 'note';
}
