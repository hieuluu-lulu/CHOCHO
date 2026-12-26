/** Who sits by the board under the banyan all day and plays with whoever comes by. */
export const BOARD_KEEPER = 'Bin';

/** Lengths in meters, times in seconds. */
export const MANDARIN_CONFIG = {
  /** One sits down from this close to the middle of the board. */
  reach: 1.9,
  /** A stool is so high, and stands so far from the middle. */
  stool: { height: 0.28, away: 0.98 },
  /** A square is so wide; whoever wins stones has them at their right, so far from the middle. */
  square: 0.36,
  pile: { aside: 1.2, along: 0.62 },
  /** Where the third one sits while two play: beyond one end of the board. */
  onlooker: { aside: -1.95, along: -0.3 },
  /** How long each thing takes the first time, and at least, if it is done again and again. */
  pace: {
    scoop: { first: 0.36, least: 0.24 },
    drop: { first: 0.22, least: 0.1 },
    win: { first: 0.55, least: 0.2 },
    refill: { first: 0.2, least: 0.12 },
  },
  quicker: 0.94,
  /** Whoever holds a direction down goes on to the next square after this long, and then so often. */
  repeat: { first: 0.34, next: 0.17 },
  /** What has just happened is told for so long. */
  told: 1.9,
  /** How long the keeper of the board thinks about a move. */
  think: { least: 0.9, spread: 0.9 },
  /**
   * How far off, in stones, they may be about how good a move is. They make it easier for whoever
   * has lost to them, and try harder against whoever has won.
   */
  whim: { first: 6, least: 1, most: 9, easier: 2, harder: 1.5 },
} as const;
