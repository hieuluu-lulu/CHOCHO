import { describe, expect, it } from 'vitest';
import { MOST_MOVES, readSitting, writeSitting } from '../../shared/boardGame';
import { chooseMove } from '../../src/game/pastimes/mandarin/opponent';
import {
  canMove,
  copyBoard,
  ENDS,
  HAND,
  layOut,
  MANDARIN,
  movesOf,
  other,
  PILES,
  placeOf,
  play,
  RING,
  ROW,
  scoreOf,
  STONES,
  type Board,
} from '../../src/game/pastimes/mandarin/rules';
import { createRandom } from '../../src/utils/createRandom';

const ALL = ROW * 2 * STONES;
const sum = (counts: readonly number[]): number => counts.reduce((all, count) => all + count, 0);

/** A board on which lie so many stones, from the left end of the row of side 0 on. */
function boardWith(ring: readonly number[], mandarins: readonly number[] = ENDS): Board {
  const board = layOut(0);
  board.stones.fill(0);
  ring.forEach((stones, place) => (board.stones[place] = stones));
  board.mandarins.fill(0);
  for (const place of mandarins) board.mandarins[place] = 1;
  return board;
}

describe('the rules of ô ăn quan', () => {
  it('begins with five stones in every square and a mandarin at either end', () => {
    const board = layOut(1);
    expect(board.stones.slice(0, RING)).toEqual([5, 5, 5, 5, 5, 0, 5, 5, 5, 5, 5, 0]);
    expect(ENDS.map((end) => board.mandarins[end])).toEqual([1, 1]);
    expect([sum(board.stones), board.turn, board.over]).toEqual([ALL, 1, false]);
    expect([scoreOf(board, 0), scoreOf(board, 1)]).toEqual([0, 0]);
    expect(movesOf(board)).toHaveLength(ROW * 2);
  });

  it('sows one stone to every place, on to the right or to the left of whoever moves', () => {
    const right = boardWith([0, 0, 3, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    const steps = play(right, { square: 2, way: 1 });
    expect(right.stones.slice(3, 6)).toEqual([1, 1, 1]);
    expect(steps.slice(0, 4).map(({ from, to }) => [from, to])).toEqual([
      [2, HAND],
      [HAND, 3],
      [HAND, 4],
      [HAND, 5],
    ]);
    const left = boardWith([0, 0, 3, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    play(left, { square: 2, way: -1 });
    expect([left.stones[1], left.stones[0], left.stones[11]]).toEqual([1, 1, 1]);
    // For whoever sits on the other side right is the other way.
    const across = boardWith([1, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0]);
    across.turn = 1;
    play(across, { square: 2, way: 1 });
    expect([across.stones[9], across.stones[10]]).toEqual([1, 1]);
  });

  it('goes on with the next square as long as there is something in it', () => {
    const board = boardWith([1, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    const steps = play(board, { square: 0, way: 1 });
    expect(steps.filter(({ to }) => to === HAND).map(({ from }) => from)).toEqual([0, 2]);
    expect(board.stones.slice(0, 6)).toEqual([0, 1, 0, 1, 1, 0]);
  });

  it('wins what lies behind an empty square, and again behind the next one', () => {
    const board = boardWith([1, 0, 0, 4, 0, 3, 1, 0, 0, 0, 0, 0], [ENDS[1]]);
    play(board, { square: 0, way: 1 });
    // One into square 1; 2 is empty, 3 is won; 4 is empty, and so is the end behind it.
    expect([board.stones[3], board.stones[5]]).toEqual([0, 0]);
    expect(scoreOf(board, 0)).toBe(7);
    expect(board.turn).toBe(1);
  });

  it('wins a mandarin with all that lies beside it, for ten', () => {
    const board = boardWith([0, 0, 1, 0, 0, 2, 1, 0, 0, 0, 0, 0]);
    const steps = play(board, { square: 2, way: 1 });
    expect(steps.at(-1)).toEqual({ from: ENDS[0], to: PILES[0], stones: 2, mandarins: 1 });
    expect(scoreOf(board, 0)).toBe(MANDARIN + 2);
  });

  it('stops before a mandarin, and before two empty places', () => {
    const before = boardWith([0, 0, 0, 1, 0, 3, 1, 0, 0, 0, 0, 0]);
    play(before, { square: 3, way: 1 });
    expect([before.stones[4], before.stones[ENDS[0]], scoreOf(before, 0)]).toEqual([1, 3, 0]);
    const empty = boardWith([1, 0, 0, 0, 4, 0, 1, 0, 0, 0, 0, 0]);
    play(empty, { square: 0, way: 1 });
    expect([empty.stones[4], scoreOf(empty, 0)]).toEqual([4, 0]);
  });

  it('moves nothing from an empty square, from that of the other one, or once it is over', () => {
    const board = boardWith([0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    for (const square of [0, -1, ROW, 0.5, NaN])
      expect(canMove(board, { square, way: 1 }), String(square)).toBe(false);
    const before = copyBoard(board);
    expect(play(board, { square: 0, way: 1 })).toEqual([]);
    expect(board).toEqual(before);
    board.over = true;
    expect(movesOf(board)).toEqual([]);
  });

  it('fills an empty row with what has been won, and lends what is missing', () => {
    const board = boardWith([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
    board.stones[PILES[0]] = 20;
    board.stones[PILES[1]] = 2;
    play(board, { square: 4, way: -1 });
    const row = Array.from({ length: ROW }, (_, square) => board.stones[placeOf(1, square)]);
    expect([row, board.over]).toEqual([[1, 1, 1, 1, 1], false]);
    // Two of their own and three that they owe: both have what they are worth, all the same.
    expect([board.stones[PILES[0]], board.stones[PILES[1]]]).toEqual([17, 0]);
    expect([scoreOf(board, 0), scoreOf(board, 1)]).toEqual([20, -3]);
  });

  it('is over once both mandarins are gone, and each takes home their own row', () => {
    const board = boardWith([0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 3, 0], [ENDS[0]]);
    board.stones[0] = 4;
    play(board, { square: 2, way: 1 });
    expect(board.over).toBe(true);
    expect(sum(board.stones.slice(0, RING))).toBe(0);
    expect([scoreOf(board, 0), scoreOf(board, 1)]).toEqual([MANDARIN + 2 + 5, 3]);
  });

  it('always comes to an end, and loses no stone, however it is played', () => {
    const random = createRandom(7);
    for (let game = 0; game < 200; game += 1) {
      const board = layOut(game % 2 === 0 ? 0 : 1);
      while (!board.over) {
        const { turn } = board;
        const moves = movesOf(board);
        expect(moves.length).toBeGreaterThan(0);
        const shown = copyBoard(board);
        const steps = play(board, moves[Math.floor(random() * moves.length)] ?? raise());
        expect(steps.length).toBeLessThan(200);
        expect(Math.min(...board.stones, ...board.mandarins)).toBeGreaterThanOrEqual(0);
        expect([sum(board.stones), sum(board.mandarins)]).toEqual([ALL, 2]);
        expect(board.turn).toBe(other(turn));
        expect(shown.moves + 1).toBe(board.moves);
      }
      expect(board.moves).toBeLessThanOrEqual(MOST_MOVES);
      const left = sum(board.stones.slice(0, RING));
      const kept = ENDS.reduce((all, end) => all + (board.mandarins[end] ?? 0) * MANDARIN, 0);
      expect(scoreOf(board, 0) + scoreOf(board, 1) + left + kept).toBe(ALL + 2 * MANDARIN);
    }
  });
});

describe('whoever has played it since they were small', () => {
  const match = (whims: readonly [number, number], games: number): number => {
    const random = createRandom(11);
    let won = 0;
    for (let game = 0; game < games; game += 1) {
      const board = layOut(game % 2 === 0 ? 0 : 1);
      while (!board.over) play(board, chooseMove(board, random, whims[board.turn]) ?? raise());
      if (scoreOf(board, 0) > scoreOf(board, 1)) won += 1;
    }
    return won / games;
  };

  it('takes a mandarin that is there to be had', () => {
    const board = boardWith([1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 0]);
    board.stones[2] = 1;
    // From the third square one stone gets to the fourth; the fifth is empty, and then he sits.
    const move = chooseMove(board, () => 0.5, 0);
    expect(move).toEqual({ square: 2, way: 1 });
  });

  it('plays the better, the less of a whim they have', () => {
    expect(match([0, 9], 30)).toBeGreaterThan(0.6);
    expect(match([1, 1000], 30)).toBeGreaterThan(0.8);
  });

  it('has nothing to choose once it is over', () => {
    expect(chooseMove({ ...layOut(0), over: true }, () => 0, 0)).toBeNull();
  });
});

describe('a game as it is told', () => {
  it('comes back as it was sent', () => {
    const sitting = { side: 1, round: 12, moves: '50917' } as const;
    expect(readSitting(JSON.parse(JSON.stringify(writeSitting(sitting))))).toEqual(sitting);
    expect(readSitting([0, 0, ''])).toEqual({ side: 0, round: 0, moves: '' });
  });

  it.each([
    ['no list', { side: 0 }],
    ['too short', [0, 0]],
    ['too long', [0, 0, '', 1]],
    ['no such side', [2, 0, '']],
    ['no such game', [0, -1, '']],
    ['half a game', [0, 0.5, '']],
    ['a game too many', [0, 1e6, '']],
    ['moves that are none', [0, 0, '12a']],
    ['too many of them', [0, 0, '1'.repeat(MOST_MOVES + 1)]],
    ['a number for them', [0, 0, 12]],
  ])('is turned down with %s', (_, sent) => {
    expect(readSitting(sent)).toBeNull();
  });
});

function raise(): never {
  throw new Error('There is no move');
}
