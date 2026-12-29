import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Sitting } from '../../shared/boardGame';
import { BOARD_KEEPER, MANDARIN_CONFIG as CONFIG } from '../../src/data/mandarin';
import { spotOf, stoolOf } from '../../src/game/pastimes/mandarin/boardPlan';
import { Mandarin, type Fellow } from '../../src/game/pastimes/mandarin/Mandarin';
import { MandarinTable, moveOf, signOf } from '../../src/game/pastimes/mandarin/MandarinTable';
import {
  HAND,
  layOut,
  movesOf,
  PILES,
  placeOf,
  RING,
  scoreOf,
  type Board,
} from '../../src/game/pastimes/mandarin/rules';
import { SowingHand } from '../../src/game/pastimes/mandarin/SowingHand';
import type { PastimeEvent, Performer, Steering } from '../../src/game/pastimes/Pastime';
import { createRandom } from '../../src/utils/createRandom';

const DT = 1 / 60;
const STILL: Steering = { moveX: 0, moveY: 0, cameraYaw: 0 };
const PLACE = { x: 40, z: -8, floor: 0 };

const settle = (table: MandarinTable, seconds = 60): number => {
  let time = 0;
  for (; table.busy && time < seconds; time += DT) table.step(DT);
  return time;
};
const lies = ({ stones, mandarins }: Readonly<Board>): unknown => [stones, mandarins];

describe('a game on the board', () => {
  const quiet = (): MandarinTable => new MandarinTable(() => undefined);

  it('has one digit for every move', () => {
    for (const move of movesOf(layOut(0))) expect(moveOf(signOf(move))).toEqual(move);
    expect(new Set(movesOf(layOut(0)).map(signOf)).size).toBe(10);
  });

  it('knows at once how it stands, and shows it stone after stone', () => {
    const done: string[] = [];
    const table = new MandarinTable((doing) => done.push(doing));
    expect(table.make({ square: 2, way: 1 })).toBe(true);
    expect([table.moves, table.busy, table.board.turn]).toEqual(['5', true, 1]);
    expect(table.shown.stones[2]).toBe(5);
    table.step(DT);
    expect([table.shown.stones[2], table.shown.stones[HAND]]).toEqual([0, 5]);
    expect(table.doing).toMatchObject({ doing: 'scoop', side: 0 });
    const time = settle(table);
    expect(lies(table.shown)).toEqual(lies(table.board));
    // Five stones and five more: quick enough to wait for, and slow enough to follow.
    expect(time).toBeGreaterThan(1.2);
    expect(time).toBeLessThan(6);
    expect(done.filter((doing) => doing === 'scoop').length).toBeGreaterThan(1);
    // Side 1 is to move: an empty square, or no square at all, is no move.
    expect(table.make({ square: 7, way: 1 })).toBe(false);
  });

  it('begins with the other side every time', () => {
    const table = quiet();
    const first = [0, 1, 2, 3].map((round) => {
      table.begin(round);
      return table.board.turn;
    });
    expect(first).toEqual([0, 1, 0, 1]);
  });

  it('follows somebody else move by move, and ends up the same', () => {
    const [theirs, mine] = [quiet(), quiet()];
    const random = createRandom(3);
    while (!theirs.board.over) {
      const moves = movesOf(theirs.board);
      const move = moves[Math.floor(random() * moves.length)];
      if (move) theirs.make(move);
      mine.follow(theirs);
      expect(mine.busy).toBe(true);
      settle(mine);
      settle(theirs);
      expect(mine.shown).toEqual(theirs.shown);
    }
    expect(mine.board).toEqual(theirs.board);
  });

  it('catches up in one go with whoever is far ahead, and sees only their last move', () => {
    const theirs = quiet();
    const steps: string[] = [];
    const mine = new MandarinTable((doing) => steps.push(doing));
    for (let move = 0; move < 6; move += 1) theirs.make(movesOf(theirs.board)[0] ?? raise());
    mine.follow({ round: 0, moves: theirs.moves.slice(0, 5) });
    settle(mine);
    steps.length = 0;
    mine.follow({ round: 0, moves: theirs.moves });
    settle(mine);
    expect(steps.filter((doing) => doing === 'scoop').length).toBeGreaterThan(0);
    expect(mine.board).toEqual(theirs.board);
    // Another game is another board.
    mine.follow({ round: 3, moves: '' });
    expect([mine.busy, mine.round, mine.moves]).toEqual([false, 3, '']);
    expect(mine.shown).toEqual(layOut(1));
  });

  it('believes nobody who says what cannot be', () => {
    const table = quiet();
    table.make({ square: 0, way: 1 });
    settle(table);
    const before = [table.moves, table.round, lies(table.board)];
    // The same square again, although it is empty by then.
    for (const moves of ['4441144411', '4'.repeat(100)]) table.follow({ round: 0, moves });
    expect([table.moves, table.round, lies(table.board)]).toEqual(before);
  });
});

class Somebody implements Performer {
  readonly position = new Vector3(PLACE.x, 0, PLACE.z + 1.3);
  facing = 0;
  horizontalSpeed = 0;
  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, _velocity: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

/** The board as one window has it, with somebody in front of it. */
function atTheBoard(fellows: readonly Fellow[] = [], seat: number | null = null) {
  const heard: PastimeEvent[] = [];
  const night = { asleep: false, seen: false };
  const player = new Somebody();
  const others = { all: fellows };
  const game = new Mandarin({
    place: PLACE,
    random: createRandom(5),
    hush: {
      get asleep() {
        return night.asleep;
      },
      ...{ blind: false, storm: false, clap: 0 },
      sees: () => night.seen,
    },
    ways: null,
    open: () => !night.asleep,
    fellows: () => others.all,
    seat: () => seat,
    emit: (event) => heard.push(event),
  });
  const run = (seconds: number, steering: Partial<Steering> = {}): void => {
    for (let time = 0; time < seconds; time += DT)
      game.update(DT, player, { ...STILL, ...steering });
  };
  /** Until something is so, or for a minute. */
  const until = (isSo: () => boolean): boolean => {
    for (let time = 0; time < 60 && !isSo(); time += DT) game.update(DT, player, STILL);
    return isSo();
  };
  const sit = (): void => {
    game.interact(player);
    run(0.5);
  };
  /** Plays on with whatever comes first, until the game is over. */
  const finish = (): void => {
    for (let move = 0; move < 60; move += 1) {
      if (!until(() => game.action !== null)) throw new Error('Nobody moves');
      if (game.action === 'playAgain') return;
      game.interact(player);
    }
  };
  return { game, player, heard, night, others, run, until, sit, finish };
}

describe('somebody at the board', () => {
  it('is asked to sit down only on foot, and only near it', () => {
    const { game, player } = atTheBoard();
    expect(game.distanceFrom(player.position, false)).toBeCloseTo(1.3);
    expect([game.action, game.active, game.carries]).toEqual(['sitDown', false, null]);
    expect(game.distanceFrom(player.position, true)).toBe(Infinity);
    player.position.x += 3;
    expect(game.distanceFrom(player.position, false)).toBe(Infinity);
  });

  it('sits down on the free stool, and begins', () => {
    const { game, player, sit } = atTheBoard();
    sit();
    const { x, z, yaw } = stoolOf(0);
    expect(player.position.x).toBeCloseTo(PLACE.x + x);
    expect(player.position.y).toBeCloseTo(CONFIG.stool.height);
    expect(player.position.z).toBeCloseTo(PLACE.z + z);
    expect(player.facing).toBeCloseTo(yaw);
    expect([game.active, game.carries, game.subject]).toEqual([true, 'playing', BOARD_KEEPER]);
    expect([game.action, game.other, game.line]).toEqual(['sowLeft', 'sowRight', 'first']);
    expect(game.chosen).toBe(placeOf(0, 2));
  });

  it('chooses a square with left and right, round and round, past the empty ones', () => {
    const { game, player, run, sit, until } = atTheBoard();
    sit();
    run(0.1, { moveX: 1 });
    run(0.1);
    expect(game.chosen).toBe(3);
    // Held down it goes on by itself, after a moment.
    run(0.25, { moveX: 1 });
    expect(game.chosen).toBe(4);
    run(0.2, { moveX: 1 });
    expect(game.chosen).toBe(0);
    run(0.1);
    game.interactOther();
    expect(until(() => game.action === 'sowLeft')).toBe(true);
    for (let turn = 0; turn < 8; turn += 1) {
      run(0.1, { moveX: -1 });
      run(0.1);
      const { stones } = game.table.board;
      expect(stones[game.chosen ?? HAND]).toBeGreaterThan(0);
    }
    expect(player.position.y).toBeCloseTo(CONFIG.stool.height);
  });

  it('gets up with forward or back, and finds the game as it was', () => {
    const { game, player, run, sit, until } = atTheBoard();
    sit();
    game.interactOther();
    until(() => game.action === 'sowLeft');
    const { moves } = game.table;
    expect(moves.length).toBe(2);
    run(0.4, { moveY: -1 });
    expect([game.active, game.sitting, player.position.y]).toEqual([false, null, 0]);
    expect(Math.hypot(player.position.x - PLACE.x, player.position.z - PLACE.z)).toBeGreaterThan(1);
    run(3);
    expect(game.table.moves).toBe(moves);
    sit();
    expect([game.table.moves, game.action]).toEqual([moves, 'sowLeft']);
  });

  it('is answered after a moment, and never moves twice', () => {
    const { game, heard, sit, until, player } = atTheBoard();
    sit();
    game.interact(player);
    expect([game.action, game.other]).toEqual([null, null]);
    game.interact(player);
    game.interactOther();
    expect(game.table.moves).toBe('4');
    expect(game.line).toBe('sowing');
    expect(until(() => !game.table.busy)).toBe(true);
    let waited = 0;
    until(() => {
      waited += DT;
      return game.table.moves.length === 2;
    });
    expect(waited).toBeGreaterThan(CONFIG.think.least);
    expect(waited).toBeLessThan(CONFIG.think.least + CONFIG.think.spread + 0.2);
    expect(heard).toContain('scoop');
    expect(heard).toContain('stone');
  });

  it('is played to its end, told once, and then begun again by the other one', () => {
    const { game, player, heard, sit, finish, until } = atTheBoard();
    sit();
    finish();
    const lead = game.count - game.total;
    expect(game.line).toBe(lead > 0 ? 'won' : lead < 0 ? 'beaten' : 'even');
    expect(heard.filter((event) => event === 'won' || event === 'lost')).toHaveLength(1);
    expect(game.count + game.total).toBe(70);
    game.interact(player);
    expect([game.table.round, game.table.moves, game.table.board.turn]).toEqual([1, '', 1]);
    expect(until(() => game.action === 'sowLeft')).toBe(true);
    expect(game.table.moves.length).toBe(1);
  });

  it('has an easier time after losing, and a harder one after winning', () => {
    const { keeper } = atTheBoard().game;
    const { first, easier, harder, least, most } = CONFIG.whim;
    keeper.learn(true);
    expect(keeper.whim).toBe(first + easier);
    for (let game = 0; game < 9; game += 1) keeper.learn(true);
    expect(keeper.whim).toBe(most);
    keeper.learn(false);
    expect(keeper.whim).toBe(most - harder);
    for (let game = 0; game < 9; game += 1) keeper.learn(false);
    expect(keeper.whim).toBe(least);
  });

  it('is up at once when a dog comes, and everything is laid out anew after a reset', () => {
    const { game, player, sit } = atTheBoard();
    sit();
    game.interact(player);
    game.leave();
    expect([game.active, game.table.moves]).toEqual([false, '4']);
    game.reset();
    expect([game.table.moves, game.table.busy]).toEqual(['', false]);
  });
});

describe('the board at night', () => {
  it('is left alone: whoever keeps it goes home once nobody looks', () => {
    const { game, player, night, run } = atTheBoard();
    night.asleep = true;
    night.seen = true;
    run(1);
    expect([game.keeper.here, game.keeper.willing]).toEqual([true, false]);
    expect(game.distanceFrom(player.position, false)).toBe(Infinity);
    // Up from the stool; there is no way home from here, so they wait until nobody looks.
    expect(game.keeper.up).toBe(1);
    night.seen = false;
    run(0.1);
    expect(game.keeper.here).toBe(false);
    night.asleep = false;
    run(0.1);
    expect([game.keeper.here, game.action]).toEqual([true, 'sitDown']);
  });

  it('sees a game to its end that has been begun, but not another one', () => {
    const { game, player, night, run, sit, until } = atTheBoard();
    sit();
    game.interact(player);
    night.asleep = true;
    for (let move = 0; move < 60 && game.line !== 'sleepy'; move += 1) {
      until(() => game.action !== null || game.line === 'sleepy');
      game.interact(player);
    }
    expect([game.line, game.action, game.table.board.over]).toEqual(['sleepy', null, true]);
    run(0.7);
    expect(game.keeper.here).toBe(false);
  });

  it('waits for a friend, if there are any about', () => {
    const { game, player, night, run, sit, others } = atTheBoard([
      { seat: 1, name: 'Na', sitting: null },
    ]);
    night.asleep = true;
    run(0.1);
    expect(game.distanceFrom(player.position, false)).toBeLessThan(Infinity);
    sit();
    expect([game.line, game.action, game.chosen]).toEqual(['alone', null, null]);
    others.all = [{ seat: 1, name: 'Na', sitting: { side: 1, round: 0, moves: '' } }];
    run(0.1);
    expect([game.subject, game.action]).toEqual(['Na', 'sowLeft']);
  });
});

/** Two windows that tell each other of the game, each a few steps late. */
function twoAtTheBoard(late = 5) {
  const windows = [atTheBoard([], 0), atTheBoard([], 1)] as const;
  const names = ['Tí', 'Na'] as const;
  const told: (Sitting | null)[][] = [[], []];
  const run = (seconds: number, inputs: readonly Partial<Steering>[] = []): void => {
    for (let time = 0; time < seconds; time += DT) {
      windows.forEach(({ game }, index) => told[index]?.push(game.sitting));
      windows.forEach(({ others }, index) => {
        const them = 1 - index;
        const sitting = told[them]?.at(-1 - late) ?? null;
        others.all = [{ seat: them, name: names[them] ?? '', sitting }];
      });
      windows.forEach(({ game, player }, index) => {
        game.update(DT, player, { ...STILL, ...inputs[index] });
      });
    }
  };
  return { tí: windows[0], na: windows[1], run };
}

describe('two friends at the board', () => {
  it('sit across from each other, and whoever keeps it looks on', () => {
    const { tí, na, run } = twoAtTheBoard();
    tí.game.interact(tí.player);
    run(1);
    expect([na.game.keeper.side, na.game.side]).toEqual([1, null]);
    na.game.interact(na.player);
    run(1);
    expect([tí.game.side, na.game.side]).toEqual([0, 1]);
    expect([tí.game.subject, na.game.subject]).toEqual(['Na', 'Tí']);
    for (const { game } of [tí, na]) {
      expect(game.keeper.side).toBeNull();
      expect(game.distanceFrom({ ...PLACE, y: 0 }, false)).toBeLessThan(Infinity);
    }
    expect([tí.game.action, na.game.action]).toEqual(['sowLeft', null]);
  });

  it('play to the end, and both have the same score', () => {
    const { tí, na, run } = twoAtTheBoard();
    for (const { game, player } of [tí, na]) {
      game.interact(player);
      run(0.5);
    }
    for (
      let step = 0;
      step < 1500 && !(tí.game.table.board.over && !tí.game.table.busy);
      step += 1
    ) {
      for (const { game, player } of [tí, na]) if (game.action === 'sowLeft') game.interact(player);
      run(0.25);
    }
    run(5);
    expect(tí.game.table.board.over).toBe(true);
    expect(na.game.table.moves).toBe(tí.game.table.moves);
    expect([na.game.count, na.game.total]).toEqual([tí.game.total, tí.game.count]);
    for (const { heard } of [tí, na])
      expect(heard.filter((event) => event === 'won' || event === 'lost').length).toBe(1);
    // Whoever wants another one begins it for both.
    na.game.interact(na.player);
    run(0.5);
    expect([tí.game.table.round, na.game.table.round]).toEqual([1, 1]);
    expect([tí.game.action, na.game.action]).toEqual([null, 'sowLeft']);
  });

  it('sort it out when both sit down on the same stool', () => {
    const { tí, na, run } = twoAtTheBoard();
    tí.game.interact(tí.player);
    na.game.interact(na.player);
    expect([tí.game.side, na.game.side]).toEqual([0, 0]);
    run(1.5);
    expect([tí.game.side, na.game.side]).toEqual([0, 1]);
    expect(na.player.position.z).toBeCloseTo(PLACE.z + stoolOf(1).z);
    expect(tí.game.table.moves).toBe(na.game.table.moves);
  });

  it('agree on one game if both have gone on by themselves', () => {
    const { tí, na, run } = twoAtTheBoard(0);
    tí.game.table.follow({ round: 0, moves: '5' });
    na.game.table.follow({ round: 0, moves: '7' });
    tí.game.interact(tí.player);
    na.game.interact(na.player);
    run(2);
    // The one with the lower place in the room is right; a later game is, in any case.
    expect(na.game.table.moves.startsWith('5')).toBe(true);
    na.game.table.begin(4);
    run(1);
    expect(tí.game.table.round).toBe(4);
  });

  it('leave the game to whoever is still there', () => {
    const { tí, na, run } = twoAtTheBoard();
    for (const { game, player } of [tí, na]) {
      game.interact(player);
      run(0.5);
    }
    tí.game.interact(tí.player);
    run(8);
    run(0.5, [{ moveY: 1 }]);
    expect([tí.game.active, na.game.active]).toEqual([false, true]);
    run(0.5);
    // Now it is played with whoever keeps the board, and the one who has got up sees it.
    expect([na.game.keeper.side, na.game.subject]).toEqual([0, BOARD_KEEPER]);
    na.game.interact(na.player);
    run(12);
    expect(na.game.table.moves.length).toBeGreaterThan(2);
    expect(tí.game.table.moves).toBe(na.game.table.moves);
  });
});

describe('what is seen of it', () => {
  it('has every square on the side of whoever it belongs to, from their left on', () => {
    for (const side of [0, 1] as const) {
      const way = side === 0 ? 1 : -1;
      const row = [0, 1, 2, 3, 4].map((square) => spotOf(placeOf(side, square)));
      expect(row.every(({ z }) => z * way > 0)).toBe(true);
      expect(row.map(({ x }) => x * way)).toEqual(
        row.map(({ x }) => x * way).sort((a, b) => a - b),
      );
      // What they have won lies at their right.
      expect(spotOf(PILES[side]).x * way).toBeGreaterThan(0.9);
      expect(Math.sign(stoolOf(side).z)).toBe(way);
    }
    const spots = Array.from({ length: RING }, (_, place) => spotOf(place));
    spots.forEach(({ x, z }, place) => {
      const next = spots[(place + 1) % RING] ?? raise();
      expect(Math.hypot(next.x - x, next.z - z)).toBeLessThan(CONFIG.square * 1.5);
    });
  });

  it('moves the hand of whoever sows, and lets it rest while the other one does', () => {
    const table = new MandarinTable(() => undefined);
    const [mine, theirs] = [new SowingHand(), new SowingHand()];
    table.make({ square: 4, way: 1 });
    let [reached, aimed] = [0, 0];
    while (table.busy) {
      table.step(DT);
      mine.step(DT, table, 0);
      theirs.step(DT, table, 1);
      reached = Math.max(reached, mine.sowing.work);
      aimed = Math.max(aimed, mine.sowing.aim);
      expect(theirs.sowing.work).toBe(0);
    }
    expect(reached).toBeGreaterThan(0.9);
    expect(aimed).toBeGreaterThan(0.5);
    for (let time = 0; time < 1; time += DT) mine.step(DT, table, 0);
    expect(mine.sowing.work).toBeLessThan(0.01);
    expect(scoreOf(table.board, 0)).toBeGreaterThanOrEqual(0);
  });
});

function raise(): never {
  throw new Error('There is nothing there');
}
