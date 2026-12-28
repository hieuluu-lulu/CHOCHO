import { describe, expect, it } from 'vitest';
import { isPuller, TUG_RULES, TugGame, type TugSide } from '../../shared/tugOfWar';

const begin = (present: number, random = (): number => 0.5): TugGame =>
  new TugGame({ random, present: () => present });

/** Lets time pass until the game is in another phase. */
function pass(game: TugGame): void {
  const before = game.state?.phase;
  for (let step = 0; step < 20_000 && game.state?.phase === before; step += 1) game.update(0.02);
}

const sideOf = (game: TugGame, who: number): TugSide | undefined =>
  game.state?.players.find((player) => player.who === who)?.side;
const pointsOf = (game: TugGame, who: number): number =>
  game.state?.players.find((player) => player.who === who)?.points ?? -1;
const sizeOf = (game: TugGame, side: TugSide): number =>
  (game.state?.players ?? []).filter((player) => player.side === side).length;

/** Beats, with everybody of `pulls` pulling so hard in each, until the round is over. */
function play(game: TugGame, pulls: Readonly<Record<number, number>>): void {
  for (let beat = 0; beat < TUG_RULES.beats && game.state?.phase === 'pull'; beat += 1) {
    for (const [who, effort] of Object.entries(pulls)) game.pull(Number(who), effort);
    game.update(TUG_RULES.beat);
  }
}

describe('kéo co', () => {
  it('fills both sides up with children for somebody alone', () => {
    const game = begin(1);
    game.call(0);
    expect(game.left).toBeLessThan(1);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'ready', round: 1, rope: 0, beat: 0 });
    expect([sizeOf(game, 0), sizeOf(game, 1)]).toEqual([TUG_RULES.side, TUG_RULES.side]);
    const children = (game.state?.players ?? []).filter(({ who }) => isPuller(who));
    expect(new Set(children.map(({ who }) => who)).size).toBe(TUG_RULES.side * 2 - 1);
  });

  it('goes to whoever pulls on the beat, and not to whoever only holds on to the rope', () => {
    for (const [effort, won] of [
      [100, 0],
      [0, 1],
    ] as const) {
      const game = begin(1);
      game.call(0);
      expect(sideOf(game, 0)).toBe(0);
      pass(game);
      // Pulling before it begins is for nothing.
      game.pull(0, 100);
      pass(game);
      expect(game.state?.phase).toBe('pull');
      play(game, { 0: effort });
      expect(game.state).toMatchObject({ phase: 'gather', won });
      expect(Math.abs(game.state?.rope ?? 0)).toBeGreaterThan(TUG_RULES.win * 0.99);
      expect(pointsOf(game, 0)).toBe(won === 0 ? TUG_RULES.points : 0);
    }
  });

  it('counts whatever comes late over a slow connection as it was pulled', () => {
    // How hard somebody pulls their own window says, by the drum that is heard there: how long it
    // takes to be told of it does not matter.
    const step = 0.02;
    const ta = 0.62 * TUG_RULES.beat;
    const beats = 10;
    const ropeWith = (late: number): number => {
      const game = begin(1);
      game.call(0);
      pass(game);
      pass(game);
      let told = 0;
      for (let time = 0; (game.state?.beat ?? beats) < beats; time += step) {
        for (; told * TUG_RULES.beat + ta + late <= time; told += 1) game.pull(0, 58);
        game.update(step);
      }
      return game.state?.rope ?? NaN;
    };
    // Everybody pulls alike, and the rope stays where it is.
    expect(ropeWith(0)).toBeCloseTo(0, 5);
    expect(ropeWith(0.35)).toBeCloseTo(0, 5);
    // From half a second on the first beat is lost, and not one after it.
    const lost = 58 / TUG_RULES.side / TUG_RULES.meter;
    expect(ropeWith(0.6)).toBeCloseTo(lost, 5);
    expect(ropeWith(1.2)).toBeCloseTo(lost, 5);
  });

  it('counts one pull in a beat, and no more than all of somebody’s strength', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    game.pull(0, 40);
    game.pull(0, 100);
    game.update(TUG_RULES.beat);
    // The two children beside the player pull as hard as the three on the other side.
    expect(game.state?.rope).toBeCloseTo((58 - (40 + 58 * 2) / 3) / TUG_RULES.meter, 5);
    const { rope } = game.state ?? {};
    game.pull(0, 9000);
    game.update(TUG_RULES.beat);
    expect(game.state).toMatchObject({ before: rope, beat: 2 });
    const jerk = (rope ?? 0) - (game.state?.rope ?? 0);
    expect(jerk).toBeCloseTo((100 - 58) / 3 / TUG_RULES.meter, 5);
  });

  it('has everybody stand where there are fewer, and lets them change over', () => {
    const game = begin(4);
    for (const who of [0, 1, 2]) game.call(who);
    expect([0, 1, 2].map((who) => sideOf(game, who))).toEqual([0, 1, 0]);
    game.change(2);
    expect(sideOf(game, 2)).toBe(1);
    // With everybody there, there is still a moment to change sides.
    game.call(3);
    expect(sideOf(game, 3)).toBe(0);
    expect(game.left).toBeLessThanOrEqual(6);
    expect(game.left).toBeGreaterThan(3);
    pass(game);
    game.change(3);
    expect(sideOf(game, 3)).toBe(0);
    expect([sizeOf(game, 0), sizeOf(game, 1)]).toEqual([3, 3]);
  });

  it('is worth what a side pulls on average, so that a few can win against many', () => {
    const game = begin(9);
    for (let who = 0; who < 9; who += 1) game.call(who);
    for (const who of [0, 2, 4]) if (sideOf(game, who) === 0) game.change(who);
    pass(game);
    pass(game);
    const few = sizeOf(game, 0) < sizeOf(game, 1) ? 0 : 1;
    const pulls = Object.fromEntries(
      (game.state?.players ?? []).map(({ who, side }) => [who, side === few ? 80 : 60]),
    );
    play(game, pulls);
    expect(game.state?.won).toBe(few);
  });

  it('is over after the last beat, for whoever is ahead by then', () => {
    let next = 0;
    // Children who pull exactly alike get nowhere.
    const even = begin(2);
    for (const who of [0, 1]) even.call(who);
    pass(even);
    pass(even);
    play(even, { 0: 58, 1: 58 });
    expect(even.state).toMatchObject({ phase: 'gather', won: null });
    const close = begin(2, () => (next += 1) % 2);
    for (const who of [0, 1]) close.call(who);
    pass(close);
    pass(close);
    play(close, { 0: 59, 1: 50 });
    expect(close.state).toMatchObject({ phase: 'gather', won: 0 });
  });

  it('goes on without somebody who leaves, and is closed once nobody plays', () => {
    const game = begin(2);
    for (const who of [0, 1]) game.call(who);
    pass(game);
    pass(game);
    game.quit(0);
    expect(game.state).toMatchObject({ phase: 'pull' });
    game.quit(1);
    expect(game.state).toBeNull();
  });
});
