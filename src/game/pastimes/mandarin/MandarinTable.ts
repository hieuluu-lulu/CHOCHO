import type { Sitting } from '../../../../shared/boardGame';
import { MANDARIN_CONFIG } from '../../../data/mandarin';
import {
  canMove,
  copyBoard,
  HAND,
  layOut,
  PILES,
  play,
  RING,
  ROW,
  take,
  type Board,
  type Move,
  type Side,
  type Step,
} from './rules';

/** What is done with stones: taken up, dropped one by one, won, or put back into an empty row. */
export type Doing = 'scoop' | 'drop' | 'win' | 'refill';
export type OnDoing = (doing: Doing, step: Step, side: Side) => void;

interface Queued {
  readonly step: Step;
  readonly doing: Doing;
  /** Whose hands do it. */
  readonly side: Side;
}

/** A move as one digit, and back. */
export const signOf = ({ square, way }: Move): string => String(square * 2 + (way > 0 ? 1 : 0));
export const moveOf = (sign: string): Move => ({
  square: Math.floor(Number(sign) / 2),
  way: Number(sign) % 2 === 1 ? 1 : -1,
});

/** The two sides take turns to begin. */
export const firstOf = (round: number): Side => (round % 2 === 0 ? 0 : 1);

function doingOf({ from, to }: Step): Doing {
  if (to === HAND) return 'scoop';
  if (from === HAND) return 'drop';
  return from < RING ? 'win' : 'refill';
}

/** Whoever moves takes up and drops; whatever is won, or put back, is somebody's own business. */
function doerOf({ to }: Step, doing: Doing, mover: Side): Side {
  if (doing === 'win') return to === PILES[0] ? 0 : 1;
  if (doing === 'refill') return to < ROW ? 0 : 1;
  return mover;
}

/**
 * A game of ô ăn quan as it is played: how it stands is known as soon as a move is made, and shown
 * stone after stone. All of it follows from which game it is and from the moves made so far, so
 * that is all that windows have to tell each other.
 */
export class MandarinTable {
  readonly #onDoing: OnDoing;
  #round = 0;
  #moves = '';
  #board = layOut(firstOf(0));
  #shown = copyBoard(this.#board);
  #queue: Queued[] = [];
  #at = 0;
  #wait = 0;
  /** How often the same thing has been done in a row: it gets quicker. */
  #inARow = 0;

  constructor(onDoing: OnDoing) {
    this.#onDoing = onDoing;
  }

  get round(): number {
    return this.#round;
  }

  get moves(): string {
    return this.#moves;
  }

  /** How it stands, and how it looks: the same once all stones have got to where they belong. */
  get board(): Readonly<Board> {
    return this.#board;
  }

  get shown(): Readonly<Board> {
    return this.#shown;
  }

  /** Whether stones are still being moved about. */
  get busy(): boolean {
    return this.#queue.length > 0;
  }

  /** Who moves them, and what they do with which ones just now; null while nobody does. */
  get doing(): Queued | null {
    return this.#queue[Math.max(this.#at - 1, 0)] ?? null;
  }

  begin(round: number): void {
    this.#round = round;
    this.#moves = '';
    this.#board = layOut(firstOf(round));
    this.#show(copyBoard(this.#board));
  }

  /** Whoever is to move makes a move. Returns whether they may. */
  make(move: Move): boolean {
    if (!canMove(this.#board, move)) return false;
    this.#moves += signOf(move);
    this.#enqueue(this.#board.turn, play(this.#board, move));
    return true;
  }

  /**
   * It stands as somebody else says it does. The last move is seen being made; if they were more
   * than one ahead, or in another game, the rest is there at once. What cannot be is ignored.
   */
  follow({ round, moves }: Pick<Sitting, 'round' | 'moves'>): void {
    if (round === this.#round && moves === this.#moves) return;
    const goesOn = round === this.#round && moves.startsWith(this.#moves);
    const fresh = goesOn ? moves.slice(this.#moves.length) : moves;
    const board = goesOn ? copyBoard(this.#board) : layOut(firstOf(round));
    let [before, mover]: [Board, Side] = [board, board.turn];
    let steps: Step[] = [];
    for (const sign of fresh) {
      const move = moveOf(sign);
      if (!canMove(board, move)) return;
      [before, mover] = [copyBoard(board), board.turn];
      steps = play(board, move);
    }
    [this.#round, this.#moves, this.#board] = [round, moves, board];
    if (!goesOn || fresh.length > 1) this.#show(copyBoard(before));
    this.#enqueue(mover, steps);
  }

  step(dt: number): void {
    if (!this.busy) return;
    this.#wait -= dt;
    while (this.#wait <= 0) {
      const next = this.#queue[this.#at];
      if (!next) {
        // What is owed is known only once everything lies where it belongs.
        this.#show(copyBoard(this.#board));
        return;
      }
      const before = this.#queue[this.#at - 1];
      this.#inARow = next.doing === before?.doing ? this.#inARow + 1 : 0;
      const { first, least } = MANDARIN_CONFIG.pace[next.doing];
      this.#at += 1;
      this.#wait += Math.max(first * MANDARIN_CONFIG.quicker ** this.#inARow, least);
      take(this.#shown, next.step);
      this.#onDoing(next.doing, next.step, next.side);
    }
  }

  #show(board: Board): void {
    this.#shown = board;
    this.#queue = [];
    [this.#at, this.#wait, this.#inARow] = [0, 0, 0];
  }

  #enqueue(mover: Side, steps: readonly Step[]): void {
    for (const step of steps) {
      const doing = doingOf(step);
      this.#queue.push({ step, doing, side: doerOf(step, doing, mover) });
    }
  }
}
