/**
 * What a crew is at: it `rests`, has its paddles `up` before the start, `rows` to the drum, takes
 * it easy on the way `home`, `cheers` or `slumps` once the race is over, and then `greets` the
 * other one.
 */
export type RaceDoing = 'rests' | 'up' | 'rows' | 'home' | 'cheers' | 'slumps' | 'greets';

/** What a player in a boat is at, for whoever poses them. */
export interface RaceMoment {
  readonly doing: RaceDoing;
  /** On the left, with the paddle on that side. */
  readonly port: boolean;
  /** Which way the other boat lies: to the left for 1, and to the right for -1. */
  readonly across: -1 | 1;
}
