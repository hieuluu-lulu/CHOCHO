import { FIRST_PULLER } from '../../shared/tugOfWar';

/**
 * Kéo co in the yard of the communal house: two sides, one rope, and a drum that gives the beat.
 * Lengths in meters, times in seconds. The rules, with their times, are in `shared/tugOfWar`.
 */

/** The children who fill up both sides, in the order of their numbers in the game. */
export const TUG_KIDS = [
  { name: 'Dừa', seed: 7401 },
  { name: 'Nhí', seed: 7402 },
  { name: 'Lượm', seed: 7403 },
  { name: 'Chanh', seed: 7404 },
  { name: 'Ổi', seed: 7405 },
  { name: 'Tẹt', seed: 7406 },
] as const;
/** And the one who beats the drum. */
export const TUG_DRUMMER = { name: 'Nghé', seed: 7407 } as const;

export const pullerName = (who: number): string => TUG_KIDS[who - FIRST_PULLER]?.name ?? '';

export const TUG_CONFIG = {
  /** From this close to where the children stand about one can ask them for a game. */
  join: 2.4,
  /** Whoever goes this far away from the rope does not play on. */
  far: 13,
  /** The first of a side stands so far from the middle of the rope, and the next so far behind. */
  first: 1.15,
  apart: 0.82,
  /** However many they are, a side is no longer than this. */
  length: 4.1,
  /** Everybody runs to their place at this pace. */
  pace: 4.4,
  /** `ta!`: this far into a beat one pulls; whoever is off by `off` seconds pulls for nothing. */
  call: 0.62,
  off: 0.42,
  least: 12,
  /** The rope moves in the first part of the next beat, as long as this share of it. */
  slide: 0.4,
  /** So long the losers sit there, and the winners jump for joy. */
  fall: 2.3,
  joy: 2.8,
} as const;

/** What is told of the game; the UI has the words. */
export type TugLine =
  /** Somebody else has called for a game; the player is in it, and waits for the others. */
  | 'called'
  | 'waiting'
  /** The rope is taken up; hò, dô, ta! */
  | 'ready'
  | 'pull'
  /** The rope has gone some way to the player's side, or away from it. */
  | 'ahead'
  | 'behind'
  /** Too late for this round. */
  | 'nextRound'
  /** The round is over. */
  | 'won'
  | 'lost'
  | 'draw'
  | 'brokenOff';
