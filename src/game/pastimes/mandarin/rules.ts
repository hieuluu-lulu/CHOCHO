import { MOST_MOVES } from '../../../../shared/boardGame';

/**
 * The rules of ô ăn quan. Two rows of five squares lie between two players, with a half circle at
 * either end: the mandarins' places. All twelve are a ring. From the left end of the row of side 0,
 * as that side sees it, come its five squares, the end to its right, the five of side 1 from their
 * left to their right, and the other end. Whoever moves one on in the ring moves to their right.
 */

export const ROW = 5;
export const RING = (ROW + 1) * 2;
/** The two ends, where the mandarins sit. */
export const ENDS = [ROW, RING - 1] as const;
/** Besides the ring stones lie in the hand of whoever moves, and before each of the two. */
export const HAND = RING;
export const PILES = [RING + 1, RING + 2] as const;
const PLACES = RING + 3;

/** A square begins with so many stones; a mandarin is worth so many. */
export const STONES = 5;
export const MANDARIN = 10;
/** Whoever has dropped so many stones in one turn has gone round often enough. */
const MOST_DROPS = 150;

export type Side = 0 | 1;
export const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** One of the five squares of whoever moves, from their left, and which way round: 1 to the right. */
export interface Move {
  readonly square: number;
  readonly way: 1 | -1;
}

/** So many stones, and perhaps a mandarin, go from one place to another. */
export interface Step {
  readonly from: number;
  readonly to: number;
  readonly stones: number;
  readonly mandarins: number;
}

export interface Board {
  /** How many stones, and how many mandarins, lie at each place. */
  readonly stones: number[];
  readonly mandarins: number[];
  turn: Side;
  over: boolean;
  moves: number;
  /** How many stones side 0 owes to side 1; negative if it is the other way round. */
  debt: number;
}

export function layOut(first: Side): Board {
  const stones = Array.from({ length: PLACES }, (_, place) =>
    place < RING && !isEnd(place) ? STONES : 0,
  );
  const mandarins = stones.map((_, place) => (isEnd(place) ? 1 : 0));
  return { stones, mandarins, turn: first, over: false, moves: 0, debt: 0 };
}

export function copyBoard(board: Board): Board {
  return { ...board, stones: [...board.stones], mandarins: [...board.mandarins] };
}

export const isEnd = (place: number): boolean => place === ENDS[0] || place === ENDS[1];

/** Where in the ring a square of a side is. */
export const placeOf = (side: Side, square: number): number => side * (ROW + 1) + square;

export const isEmpty = ({ stones, mandarins }: Board, place: number): boolean =>
  (stones[place] ?? 0) + (mandarins[place] ?? 0) === 0;

export function canMove(board: Board, { square }: Move): boolean {
  const inRow = Number.isInteger(square) && square >= 0 && square < ROW;
  return !board.over && inRow && !isEmpty(board, placeOf(board.turn, square));
}

export function movesOf(board: Board): Move[] {
  const moves: Move[] = [];
  for (let square = 0; square < ROW; square += 1)
    for (const way of [-1, 1] as const) {
      const move = { square, way };
      if (canMove(board, move)) moves.push(move);
    }
  return moves;
}

/** What a side has won so far, with what it is owed. */
export function scoreOf(board: Board, side: Side): number {
  const pile = PILES[side];
  const owed = side === 0 ? -board.debt : board.debt;
  return (board.stones[pile] ?? 0) + (board.mandarins[pile] ?? 0) * MANDARIN + owed;
}

/** Puts one step into effect. */
export function take(board: Board, { from, to, stones, mandarins }: Step): void {
  board.stones[from] = (board.stones[from] ?? 0) - stones;
  board.stones[to] = (board.stones[to] ?? 0) + stones;
  board.mandarins[from] = (board.mandarins[from] ?? 0) - mandarins;
  board.mandarins[to] = (board.mandarins[to] ?? 0) + mandarins;
}

/**
 * Makes a move on a board, and returns everything that is moved about on it for that, one step
 * after the other. The stones of the square are dropped one by one along the ring. If the next
 * square has some, they are taken up, and it goes on; if it is empty, all that lies in the one
 * after it is won, and so on over the next empty one. Before a mandarin's place, and before two
 * empty ones, the turn is over.
 */
export function play(board: Board, move: Move): Step[] {
  if (!canMove(board, move)) return [];
  const steps: Step[] = [];
  const all = (from: number, to: number): void => {
    const step = {
      ...{ from, to, stones: board.stones[from] ?? 0 },
      mandarins: board.mandarins[from] ?? 0,
    };
    take(board, step);
    steps.push(step);
  };
  const next = (place: number, by = 1): number => (place + move.way * by + RING * 2) % RING;
  const side = board.turn;
  let place = placeOf(side, move.square);
  let drops = 0;
  for (;;) {
    all(place, HAND);
    while ((board.stones[HAND] ?? 0) > 0) {
      place = next(place);
      const step = { from: HAND, to: place, stones: 1, mandarins: 0 };
      take(board, step);
      steps.push(step);
      drops += 1;
    }
    place = next(place);
    if (isEmpty(board, place) || isEnd(place) || drops >= MOST_DROPS) break;
  }
  while (isEmpty(board, place) && !isEmpty(board, next(place))) {
    all(next(place), PILES[side]);
    place = next(place, 2);
  }
  board.moves += 1;
  board.turn = other(side);
  const done = ENDS.every((end) => isEmpty(board, end)) || board.moves >= MOST_MOVES;
  if (done || !refill(board, steps)) {
    // “Hết quan, tàn dân, thu quân, kéo về”: each takes home what is left in their own row.
    for (const each of [0, 1] as const)
      for (let square = 0; square < ROW; square += 1) {
        const home = placeOf(each, square);
        if (!isEmpty(board, home)) all(home, PILES[each]);
      }
    board.over = true;
  }
  return steps;
}

/**
 * Whoever has nothing left in their row puts one stone into every square of it, from what they
 * have won, or else borrowed from the other one. Returns whether there were enough.
 */
function refill(board: Board, steps: Step[]): boolean {
  const side = board.turn;
  const row = Array.from({ length: ROW }, (_, square) => placeOf(side, square));
  if (row.some((place) => !isEmpty(board, place))) return true;
  const [mine, theirs] = [PILES[side], PILES[other(side)]];
  if ((board.stones[mine] ?? 0) + (board.stones[theirs] ?? 0) < ROW) return false;
  for (const place of row) {
    const borrows = (board.stones[mine] ?? 0) === 0;
    const step = { from: borrows ? theirs : mine, to: place, stones: 1, mandarins: 0 };
    take(board, step);
    steps.push(step);
    if (borrows) board.debt += side === 0 ? 1 : -1;
  }
  return true;
}
