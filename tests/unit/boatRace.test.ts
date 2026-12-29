import { describe, expect, it } from 'vitest';
import {
  beatLength,
  BOAT_SEATS,
  isRower,
  playRace,
  RACE_RULES,
  RaceGame,
  readRaceRequest,
  readRaceState,
  rowerAt,
  SPRINT_FROM,
  type RacePlayer,
  type RaceSide,
} from '../../shared/boatRace';

const begin = (present: number, random = (): number => 0.5): RaceGame =>
  new RaceGame({ random, present: () => present });

/** Lets time pass until the race is in another phase. */
function pass(game: RaceGame): void {
  const before = game.state?.phase;
  for (let step = 0; step < 20_000 && game.state?.phase === before; step += 1) game.update(0.02);
}

const find = (game: RaceGame, who: number): RacePlayer | undefined =>
  game.state?.players.find((player) => player.who === who);
const inBoat = (game: RaceGame, side: RaceSide): number =>
  (game.state?.players ?? []).filter((player) => player.side === side && player.seat !== null)
    .length;

/** Rows a race to its end, everybody of `efforts` this well in every beat; returns its seconds. */
function row(game: RaceGame, efforts: Readonly<Record<number, number>>): number {
  let seconds = 0;
  let beat = -1;
  while (game.state?.phase === 'race' && seconds < 200) {
    if (game.state.beat !== beat) {
      beat = game.state.beat;
      for (const [who, effort] of Object.entries(efforts)) game.row(Number(who), effort);
    }
    game.update(0.02);
    seconds += 0.02;
  }
  return seconds;
}

/** Chance that can be had again. */
function chance(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** One race of somebody alone who rows so well, or as well as `effort` says. */
function alone(seed: number, effort: () => number): { won: RaceSide | null; seconds: number } {
  const game = begin(1, chance(seed));
  game.call(0);
  pass(game);
  pass(game);
  let seconds = 0;
  let beat = -1;
  while (game.state?.phase === 'race') {
    if (game.state.beat !== beat) game.row(0, effort());
    beat = game.state.beat;
    game.update(0.05);
    seconds += 0.05;
  }
  return { won: game.state?.won ?? null, seconds };
}

describe('đua ghe', () => {
  it('takes somebody alone into a boat, and has the paddles up and the drum beat', () => {
    const game = begin(1);
    expect(game.state).toBeNull();
    game.call(0);
    expect(game.state).toMatchObject({ phase: 'gather', round: 0 });
    expect(find(game, 0)).toMatchObject({ role: 'ready', side: 0, seat: 2, points: 0 });
    // Nobody waits for others who are not there; but one has to get to the boat, even in a hurry.
    expect(game.left).toBe(RACE_RULES.board);
    game.call(0);
    expect(game.left).toBe(RACE_RULES.board);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'ready', round: 1, gone: [0, 0], beat: 0 });
    expect(find(game, 0)?.role).toBe('rows');
    // Whoever dips their paddle before the drum does it for nothing.
    game.row(0, 100);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'race', beat: 0, gone: [0, 0] });
    expect(game.left).toBeCloseTo(beatLength(0), 1);
    game.row(0, 0);
    game.update(beatLength(0));
    expect(game.state?.beat).toBe(1);
    expect(game.state?.gone[0]).toBeLessThan(game.state?.gone[1] ?? 0);
  });

  it('has a drum that quickens, and never slows down', () => {
    const lengths = Array.from({ length: 60 }, (_, beat) => beatLength(beat));
    lengths.forEach((length, beat) => {
      expect(length).toBeLessThanOrEqual(lengths[beat - 1] ?? Infinity);
    });
    expect(beatLength(0)).toBeGreaterThan(beatLength(SPRINT_FROM));
    expect(beatLength(SPRINT_FROM)).toBeLessThan(beatLength(SPRINT_FROM - 1));
  });

  it('tells after every beat how far both were and are, and how long the next one takes', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    let last = game.state;
    let seconds = 0;
    for (let step = 0; step < 4000 && game.state?.phase === 'race'; step += 1) {
      game.update(0.013);
      seconds += 0.013;
      const { state } = game;
      if (state === last || state.phase !== 'race') continue;
      expect(state.before).toEqual(last?.gone);
      expect(state.left).toBeGreaterThan(beatLength(state.beat) - 0.02);
      expect(state.left).toBeLessThanOrEqual(beatLength(state.beat) + 1e-6);
      last = state;
    }
    // Not a moment gets lost between two beats.
    const beats = last?.beat ?? 0;
    const all = Array.from({ length: beats + 1 }, (_, beat) => beatLength(beat));
    expect(seconds).toBeCloseTo(
      all.reduce((sum, length) => sum + length, 0),
      0,
    );
  });

  it('counts one stroke in a beat, and no more than all of somebody’s strength', () => {
    const [one, two] = [begin(1), begin(1)];
    for (const game of [one, two]) {
      game.call(0);
      pass(game);
      pass(game);
    }
    one.row(0, 60);
    one.row(0, 100);
    two.row(0, 60);
    for (const game of [one, two]) game.update(beatLength(0));
    expect(one.state?.gone).toEqual(two.state?.gone);
    one.row(0, 9000);
    two.row(0, 100);
    for (const game of [one, two]) game.update(beatLength(1));
    expect(one.state?.gone).toEqual(two.state?.gone);
    expect(one.state?.together).toEqual([true, false]);
  });

  it('is over in less than a minute, and can be won and lost by somebody alone', () => {
    const races = Array.from({ length: 40 }, (_, seed) => seed * 7919 + 13);
    const wins = (effort: (seed: number) => () => number): number =>
      races.filter((seed) => alone(seed, effort(seed)).won === 0).length;
    // Always right on the beat, never at all, and as somebody plays who is right now and then.
    expect(wins(() => () => 100)).toBe(races.length);
    expect(wins(() => () => 0)).toBe(0);
    const sometimes = wins((seed) => {
      const next = chance(seed + 5);
      return () => 50 + next() * 45;
    });
    expect(sometimes).toBeGreaterThan(races.length * 0.15);
    expect(sometimes).toBeLessThan(races.length * 0.85);
    for (const seed of races.slice(0, 8)) {
      const { seconds } = alone(seed, () => 65);
      expect(seconds).toBeGreaterThan(38);
      expect(seconds).toBeLessThan(52);
    }
  });

  it('gives the race to the boat whose bow was over the line first', () => {
    const game = begin(2);
    for (const who of [0, 1]) game.call(who);
    expect([find(game, 0)?.side, find(game, 1)?.side]).toEqual([0, 1]);
    pass(game);
    pass(game);
    row(game, { 0: 70, 1: 95 });
    expect(game.state).toMatchObject({ phase: 'gather', won: 1 });
    expect(Math.max(...(game.state?.gone ?? []))).toBeGreaterThanOrEqual(RACE_RULES.distance);
    expect(find(game, 1)).toMatchObject({ points: RACE_RULES.points, role: 'waits' });
    expect(find(game, 0)).toMatchObject({ points: 0, role: 'waits' });
    // Both keep their seats, and the boats have time to go home before anybody starts again.
    expect(find(game, 0)?.seat).not.toBeNull();
    for (const who of [0, 1, 0, 1]) game.call(who);
    expect(game.left).toBeGreaterThan(RACE_RULES.rest - 0.5);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'ready', round: 2, gone: [0, 0], won: null });
  });

  it('knows no winner where both are over the line at once', () => {
    const game = begin(2);
    for (const who of [0, 1]) game.call(who);
    pass(game);
    pass(game);
    row(game, { 0: 80, 1: 80 });
    expect(game.state).toMatchObject({ phase: 'gather', won: null });
  });

  it('is worth what a boat does on average, so that a few can win against many', () => {
    const game = begin(8);
    for (let who = 0; who < 8; who += 1) game.call(who);
    for (const who of [0, 2]) game.change(who);
    expect([inBoat(game, 0), inBoat(game, 1)]).toEqual([2, 6]);
    pass(game);
    pass(game);
    const efforts = Object.fromEntries(
      (game.state?.players ?? []).map(({ who, side }) => [who, side === 0 ? 72 : 58]),
    );
    row(game, efforts);
    expect(game.state?.won).toBe(0);
  });

  it('goes a little farther when all people of a boat are right together', () => {
    const game = begin(4);
    for (const who of [0, 1, 2, 3]) game.call(who);
    pass(game);
    pass(game);
    // Alike on average; but only in one of the boats all of them are right.
    for (const [who, effort] of [
      [0, 80],
      [2, 80],
      [1, 100],
      [3, 60],
    ] as const)
      game.row(who, effort);
    game.update(beatLength(0));
    expect(game.state?.together).toEqual([true, false]);
    const [near, far] = game.state?.gone ?? [0, 0];
    expect(near - far).toBeCloseTo(RACE_RULES.bonus, 5);
  });

  it('gives everybody a seat of their own, and the other boat to whoever asks for it', () => {
    const game = begin(9);
    for (let who = 0; who < 5; who += 1) game.call(who);
    const seats = (game.state?.players ?? []).map(({ side, seat }) => rowerAt(side, seat ?? -1));
    expect(new Set(seats).size).toBe(5);
    expect(seats.every(isRower)).toBe(true);
    game.change(0);
    expect(find(game, 0)?.side).toBe(1);
    game.call(5);
    expect([inBoat(game, 0), inBoat(game, 1)]).toEqual([3, 3]);
    pass(game);
    pass(game);
    const before = find(game, 0);
    game.change(0);
    expect(find(game, 0)).toEqual(before);
  });

  it('has room for sixteen, and lets the rest in first the next time', () => {
    const game = begin(19);
    for (let who = 0; who < 19; who += 1) game.call(who);
    expect([inBoat(game, 0), inBoat(game, 1)]).toEqual([BOAT_SEATS, BOAT_SEATS]);
    expect([16, 17, 18].map((who) => find(game, who)?.seat)).toEqual([null, null, null]);
    // There is no seat to change into either.
    game.change(0);
    expect(find(game, 0)?.side).toBe(0);
    pass(game);
    expect([16, 17, 18].map((who) => find(game, who)?.role)).toEqual(['waits', 'waits', 'waits']);
    pass(game);
    // Whoever comes in the middle of a race waits for the next one as well.
    game.call(19);
    expect(find(game, 19)).toMatchObject({ role: 'waits', seat: null });
    row(game, {});
    for (let who = 0; who < 20; who += 1) game.call(who);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'ready', round: 2 });
    for (const who of [16, 17, 18, 19]) expect(find(game, who)?.role).toBe('rows');
    const seats = (game.state?.players ?? []).filter(({ seat }) => seat !== null);
    expect(new Set(seats.map(({ side, seat }) => rowerAt(side, seat ?? -1))).size).toBe(16);
    expect((game.state?.players ?? []).filter(({ role }) => role === 'waits')).toHaveLength(4);
  });

  it('puts whoever does not ask for another race ashore, and is over without anybody', () => {
    const game = begin(2);
    for (const who of [0, 1]) game.call(who);
    pass(game);
    pass(game);
    row(game, { 0: 50, 1: 50 });
    game.call(0);
    pass(game);
    expect(find(game, 0)?.role).toBe('rows');
    expect(find(game, 1)).toMatchObject({ role: 'waits', seat: null });
    pass(game);
    row(game, { 0: 50 });
    pass(game);
    expect(game.state).toBeNull();
  });

  it('goes on without whoever leaves in the middle, and not without anybody who rows', () => {
    const game = begin(3);
    for (const who of [0, 1]) game.call(who);
    pass(game);
    pass(game);
    game.update(5);
    game.call(2);
    game.quit(0);
    expect(game.state?.phase).toBe('race');
    expect(find(game, 0)).toBeUndefined();
    game.quit(1);
    expect(game.state).toMatchObject({ phase: 'gather', won: null });
    expect(find(game, 2)?.role).toBe('waits');
    game.quit(2);
    expect(game.state).toBeNull();
    // And what never was cannot be left.
    game.quit(2);
    game.row(2, 50);
    game.update(1);
    expect(game.state).toBeNull();
  });

  it('is not for those of the village to call', () => {
    const game = begin(1);
    game.call(rowerAt(1, 3));
    expect(game.state).toBeNull();
  });

  it('counts whatever comes late over a slow connection as it was rowed', () => {
    const goneWith = (late: number): number => {
      const game = begin(1);
      game.call(0);
      pass(game);
      pass(game);
      const step = 0.02;
      const beats = 12;
      let due = 0.62 * beatLength(0) + late;
      let next = 0;
      for (let time = 0; (game.state?.beat ?? beats) < beats; time += step) {
        if (time >= due) {
          game.row(0, 60);
          next += 1;
          due += 0.38 * beatLength(next - 1) + 0.62 * beatLength(next);
        }
        game.update(step);
      }
      return game.state?.gone[0] ?? NaN;
    };
    expect(goneWith(0.3)).toBeCloseTo(goneWith(0), 5);
    // From half a second on the first beat is lost, and not one after it.
    const lost = ((60 / 100) * RACE_RULES.drive * 2) / 3;
    expect(goneWith(0) - goneWith(0.6)).toBeCloseTo(lost, 5);
  });
});

describe('the messages of a race', () => {
  it('reads what a window asks for, and nothing else', () => {
    expect(readRaceRequest({ act: 'row', effort: 70 })).toEqual({ act: 'row', effort: 70 });
    expect(readRaceRequest({ act: 'row', effort: 101 })).toBeNull();
    expect(readRaceRequest({ act: 'row', effort: '70' })).toBeNull();
    expect(readRaceRequest({ act: 'sink', effort: 0 })).toBeNull();
    expect(readRaceRequest({ act: 'call' })).toBeNull();
  });

  it('reads how a race stands just as it was told', () => {
    const game = begin(2);
    for (const who of [0, 1]) playRace(game, who, { act: 'call', effort: 0 });
    playRace(game, 1, { act: 'change', effort: 0 });
    const over = (): unknown => JSON.parse(JSON.stringify(game.state)) as unknown;
    expect(readRaceState(over())).toEqual(game.state);
    pass(game);
    pass(game);
    for (let beat = 0; beat < 5; beat += 1) {
      playRace(game, 0, { act: 'row', effort: 90 });
      game.update(beatLength(beat));
      expect(readRaceState(over())).toEqual(game.state);
    }
    playRace(game, 1, { act: 'quit', effort: 0 });
    expect(readRaceState(over())).toEqual(game.state);
  });

  it('takes nothing that cannot be', () => {
    const game = begin(1);
    game.call(0);
    const good = game.state;
    expect(readRaceState(good)).not.toBeNull();
    const player = good?.players[0];
    for (const wrong of [
      { phase: 'swim' },
      { left: 1e9 },
      { left: '3' },
      { gone: [1] },
      { gone: [1, -4] },
      { gone: [1, 1e7] },
      { before: null },
      { together: [true, 1] },
      { won: 2 },
      { round: -1 },
      { players: {} },
      { players: [{ ...player, seat: 8 }] },
      { players: [{ ...player, side: 2 }] },
      { players: [{ ...player, who: 64 }] },
      { players: [{ ...player, role: 'sleeps' }] },
    ])
      expect(readRaceState({ ...good, ...wrong })).toBeNull();
    expect(readRaceState(null)).toBeNull();
  });
});
