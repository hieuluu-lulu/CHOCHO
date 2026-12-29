import { describe, expect, it } from 'vitest';
import {
  BOM,
  isFieldKid,
  MATCH_RULES,
  MatchGame,
  NO,
  playMatch,
  readMatchRequest,
  readMatchState,
  TEO,
  type MatchSide,
  type MatchState,
} from '../../shared/footballMatch';
import { framesFor, KID_DOES, PITCH_RATE } from '../../shared/pitch';

/** A match, with everybody in the room who is not in `away`. */
function field(present = 2) {
  const away = new Set<number>();
  const game = new MatchGame({ present: () => present, isHere: (who) => !away.has(who) });
  const state = (): MatchState => {
    if (!game.state) throw new Error('Nobody plays');
    return game.state;
  };
  const pass = (seconds: number): void => {
    for (let left = seconds; left > 1e-6; left -= 0.1) game.update(Math.min(left, 0.1));
  };
  const people = (side?: MatchSide): number[] =>
    state()
      .players.filter((one) => !isFieldKid(one.who) && one.role === 'plays')
      .filter((one) => side === undefined || one.side === side)
      .map(({ who }) => who);
  const teo = (): MatchSide | null => state().players.find(({ who }) => who === TEO)?.side ?? null;
  /** Everybody calls, and the ball rolls. */
  const begin = (...who: number[]): void => {
    for (const one of who) game.call(one);
    pass(MATCH_RULES.gather + MATCH_RULES.ready + 0.2);
    expect(state().phase).toBe('play');
  };
  return { game, away, state, pass, people, teo, begin };
}

describe('a match of everybody in the room', () => {
  it('goes from the call to the kick-off, and begins at once when it is asked for twice', () => {
    const { game, state, pass, people } = field(5);
    expect(game.state).toBeNull();
    game.call(0);
    expect([state().phase, state().left, state().round]).toEqual(['gather', MATCH_RULES.gather, 0]);
    game.call(1);
    expect(state().players.map(({ who, side }) => [who, side])).toEqual([
      [0, 0],
      [1, 1],
    ]);
    pass(3);
    expect(state().phase).toBe('gather');
    game.call(1);
    pass(0.6);
    expect(state().phase).toBe('ready');
    expect(people()).toEqual([0, 1]);
    pass(MATCH_RULES.ready);
    expect([state().phase, state().round, state().score]).toEqual(['play', 1, [0, 0]]);
  });

  it('begins by itself once everybody who is there has joined', () => {
    const { game, state, pass } = field(2);
    game.call(0);
    pass(5);
    game.call(1);
    expect(game.left).toBeLessThanOrEqual(6);
    pass(6.1);
    expect(state().phase).toBe('ready');
  });

  it('is played by somebody who is the only one there, against Tèo', () => {
    const { game, state, pass, teo } = field(1);
    game.call(0);
    pass(0.6);
    expect([state().phase, teo()]).toEqual(['ready', 1]);
    expect(state().players.map(({ who, role, side }) => [who, role, side])).toEqual([
      [0, 'plays', 0],
      [TEO, 'plays', 1],
      [BOM, 'keeps', 1],
      [NO, 'keeps', 0],
    ]);
  });

  it('lets people change sides while they gather, and Tèo makes up for it', () => {
    const { game, begin, people, teo, state } = field(3);
    game.call(0);
    game.call(1);
    game.change(1);
    begin(0);
    expect([people(0), people(1), teo()]).toEqual([[0, 1], [], 1]);
    game.change(1);
    expect(people(0)).toEqual([0, 1]);
    game.call(2);
    // Whoever comes later runs onto the field, where there are fewer.
    expect([people(1), teo(), state().phase]).toEqual([[2], 1, 'play']);
    game.call(3);
    expect([people(1), teo()]).toEqual([[2, 3], null]);
  });

  it('has room for four a side; the others wait, and take the place of whoever goes', () => {
    const { game, begin, people, state, pass } = field(12);
    begin(...Array.from({ length: 10 }, (_, who) => who));
    expect([people(0).length, people(1).length]).toEqual([4, 4]);
    const roleOf = (who: number) => state().players.find((one) => one.who === who)?.role;
    expect([roleOf(8), roleOf(9)]).toEqual(['waits', 'waits']);
    game.quit(2);
    expect([roleOf(8), roleOf(9), people(0)]).toEqual(['plays', 'waits', [0, 4, 6, 8]]);
    game.goal(0, 0, 0);
    pass(MATCH_RULES.cheer + MATCH_RULES.ready + 0.2);
    game.goal(0, 0, 0);
    pass(MATCH_RULES.cheer + MATCH_RULES.ready + 0.2);
    game.goal(0, 0, 0);
    pass(MATCH_RULES.over + 0.1);
    // Whoever has waited is in the next one; whoever has played has to say so.
    expect([state().phase, roleOf(9), roleOf(0)]).toEqual(['gather', 'ready', 'rests']);
    for (let who = 20; who < 50; who += 1) game.call(who);
    const waiting = state().players.filter(({ role }) => role === 'waits').length;
    expect(waiting).toBe(MATCH_RULES.queue);
  });

  it('counts goals only from the window that has the ball, and ends with the third', () => {
    const { game, begin, state, pass } = field(2);
    begin(0, 1);
    expect(state().runs).toBe(0);
    game.goal(1, 1, 1);
    expect(state().score).toEqual([0, 0]);
    game.goal(0, 1, 1);
    expect([state().phase, state().score, state().scorer]).toEqual(['cheer', [0, 1], 1]);
    // The same one is not told twice.
    game.goal(0, 1, 1);
    expect(state().score).toEqual([0, 1]);
    const { clock } = state();
    pass(MATCH_RULES.cheer + 0.1);
    expect([state().phase, state().clock]).toEqual(['ready', clock]);
    pass(MATCH_RULES.ready);
    // Into one's own goal: nobody is named.
    game.goal(0, 0, 1);
    expect([state().score, state().scorer, state().scored]).toEqual([[1, 1], null, 0]);
    pass(MATCH_RULES.cheer + MATCH_RULES.ready + 0.2);
    game.goal(0, 0, 0);
    pass(MATCH_RULES.cheer + MATCH_RULES.ready + 0.2);
    game.goal(0, 0, 0);
    expect([state().phase, state().won]).toEqual(['over', 0]);
    expect(
      state()
        .players.slice(0, 2)
        .map(({ points }) => points),
    ).toEqual([3, 0]);
    pass(MATCH_RULES.over + 0.1);
    expect(state().phase).toBe('gather');
    // Nobody wants another one: the field is Tèo's again.
    pass(MATCH_RULES.gather + 0.1);
    expect(game.state).toBeNull();
  });

  it('is over when the time is up, for whoever is ahead, or for nobody', () => {
    const { game, begin, state, pass } = field(2);
    begin(0, 1);
    pass(game.clock + 0.2);
    expect([state().phase, state().won]).toEqual(['over', null]);
    expect(
      state()
        .players.slice(0, 2)
        .map(({ points }) => points),
    ).toEqual([1, 1]);
  });

  it('hands the ball to another window when the first one goes, and waits if there is none', () => {
    const { game, away, begin, state, pass } = field(3);
    begin(3, 1, 2);
    expect(game.runs).toBe(1);
    away.add(1);
    pass(0.1);
    expect(game.runs).toBe(2);
    // Whoever is back does not get it back.
    away.delete(1);
    pass(0.1);
    expect(game.runs).toBe(2);
    for (const who of [1, 2, 3]) away.add(who);
    pass(0.1);
    const { clock } = game;
    pass(5);
    expect([game.runs, game.clock, state().phase]).toEqual([null, clock, 'play']);
    away.delete(3);
    pass(0.1);
    expect(game.runs).toBe(3);
  });

  it('goes on with Tèo when one side has nobody left, and ends with the last of them', () => {
    const { game, begin, people, teo, state } = field(2);
    begin(0, 1);
    expect(teo()).toBeNull();
    game.quit(1);
    expect([people(1), teo(), state().phase]).toEqual([[], 1, 'play']);
    game.quit(0);
    expect(game.state).toBeNull();
  });

  it('tells the same object until something changes', () => {
    const { game, begin, state } = field(2);
    begin(0, 1);
    const before = state();
    game.update(0.1);
    expect(game.state).toBe(before);
    playMatch(game, 0, { act: 'goal', side: 0, scorer: 0 });
    expect(game.state).not.toBe(before);
  });

  it('reads what it has written, and nothing else', () => {
    const { game, begin, state } = field(2);
    begin(0, 1);
    game.goal(0, 0, 0);
    const sent = JSON.parse(JSON.stringify(state())) as Record<string, unknown>;
    expect(readMatchState(sent)).toEqual(state());
    for (const wrong of [
      { phase: 'half-time' },
      { score: [1] },
      { score: [1, -1] },
      { scored: 2 },
      { scorer: 99 },
      { runs: 'me' },
      { players: [{ who: 0, role: 'referee', side: 0, points: 0 }] },
      { players: null },
      { clock: 'late' },
    ])
      expect(readMatchState({ ...sent, ...wrong }), JSON.stringify(wrong)).toBeNull();
    expect(readMatchState(null)).toBeNull();
    const request = { act: 'goal', side: 1, scorer: TEO } as const;
    expect(readMatchRequest(request)).toEqual(request);
    expect(readMatchRequest({ ...request, scorer: null })?.scorer).toBeNull();
    for (const wrong of [{ act: 'cheat' }, { side: 3 }, { scorer: -1 }])
      expect(readMatchRequest({ ...request, ...wrong })).toBeNull();
  });
});

describe('what is told of the ball', () => {
  it('is less the more there are who look on, and nothing far away', () => {
    expect(framesFor(10, 1, 2)).toBe(2);
    expect(framesFor(200, 1, 2)).toBe(0);
    for (const others of [5, 20, 56]) {
      const every = framesFor(10, others, 7);
      expect((others * PITCH_RATE) / every + 7 * PITCH_RATE).toBeLessThanOrEqual(480);
    }
    expect(Object.values(KID_DOES).reduce((sum, bit) => sum + bit, 0)).toBe(15);
  });
});
