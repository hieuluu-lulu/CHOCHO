/** How a game of ô ăn quan stands with somebody who sits at it, as they tell it to the others. */
export interface Sitting {
  /** On which side of the board they sit. */
  readonly side: 0 | 1;
  /** Which game it is, counted from 0 on. */
  readonly round: number;
  /** Every move that has been made in it, by either side: one digit for each. */
  readonly moves: string;
}

export const MOST_ROUNDS = 9999;
/** A game is over after so many moves, if it does not end by itself. */
export const MOST_MOVES = 100;
const MOVES = /^\d*$/;

export const writeSitting = ({ side, round, moves }: Sitting): unknown[] => [side, round, moves];

/** Null unless all of it is as it should be; whether the moves can be made is not known here. */
export function readSitting(sent: unknown): Sitting | null {
  if (!Array.isArray(sent) || sent.length !== 3) return null;
  const [side, round, moves] = sent as readonly unknown[];
  if (side !== 0 && side !== 1) return null;
  if (typeof round !== 'number' || !Number.isInteger(round)) return null;
  if (round < 0 || round > MOST_ROUNDS) return null;
  if (typeof moves !== 'string' || moves.length > MOST_MOVES || !MOVES.test(moves)) return null;
  return { side, round, moves };
}
