import { copyBoard, movesOf, other, play, scoreOf, type Board, type Move } from './rules';

/** What there is to win in the answer to a move counts for so much of what the move wins. */
const CAUTION = 0.7;

/**
 * The move of somebody of the village who has played this since they were small: they see what a
 * move wins, and what the other one can win after it. `whim` is how much better or worse than it is
 * they may take a move to be, in stones: with much of it they play as children do.
 */
export function chooseMove(board: Board, random: () => number, whim: number): Move | null {
  const side = board.turn;
  let best: Move | null = null;
  let most = -Infinity;
  for (const move of movesOf(board)) {
    const after = copyBoard(board);
    play(after, move);
    const worth = lead(after, side) - (after.over ? 0 : CAUTION * bestReply(after));
    const felt = worth + (random() - 0.5) * 2 * whim;
    if (felt <= most) continue;
    [best, most] = [move, felt];
  }
  return best;
}

const lead = (board: Board, side: Board['turn']): number =>
  scoreOf(board, side) - scoreOf(board, other(side));

/** How much whoever is to move now can gain on the other one by it. */
function bestReply(board: Board): number {
  const side = board.turn;
  const before = lead(board, side);
  let most = -Infinity;
  for (const move of movesOf(board)) {
    const after = copyBoard(board);
    play(after, move);
    most = Math.max(most, lead(after, side) - before);
  }
  return most === -Infinity ? 0 : most;
}
