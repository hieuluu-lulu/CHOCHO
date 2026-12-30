import { describe, expect, it } from 'vitest';
import {
  FIRST_HELPER,
  HEIST_ACTS,
  HEIST_POSTS,
  HEIST_RULES,
  HeistGame,
  HELPER_COUNT,
  isHelper,
  PAIR_COUNT,
  playHeist,
  readHeistRequest,
  readHeistState,
  type HeistAct,
  type HeistPost,
  type HeistState,
} from '../../shared/sandalHeist';

const { gather, ready, heist, fish, take, whistle, helped, goal, points } = HEIST_RULES;
const [LI, ROM] = [FIRST_HELPER, FIRST_HELPER + 1];
const STEP = 1 / 30;

/** A game with so many people in the room. */
function gameOf(present = 1) {
  const game = new HeistGame({ present: () => present });
  const wait = (seconds: number): void => {
    for (let time = 0; time < seconds; time += STEP) game.update(STEP);
  };
  const state = (): HeistState => {
    if (!game.state) throw new Error('Nobody plays');
    return game.state;
  };
  const of = (who: number) => {
    const player = state().players.find((one) => one.who === who);
    if (!player) throw new Error(`${String(who)} is not there`);
    return player;
  };
  const until = (phase: string): void => {
    for (let time = 0; state().phase !== phase; time += STEP) {
      if (time > gather + ready + heist + 1) throw new Error(`Never ${phase}`);
      game.update(STEP);
    }
  };
  /** Those people call, and the round begins with everybody at the post they are to have. */
  const open = (posts: Readonly<Record<number, HeistPost>>): void => {
    const all = Object.entries(posts).map(([who, post]) => [Number(who), post] as const);
    for (const [who] of all) game.call(who);
    until('ready');
    for (const [who, post] of all) game.post(who, post);
    until('heist');
  };
  return { game, wait, state, of, until, open };
}

/** Takes so many pairs, one after the other, from this one on. */
function carry({ game, wait }: ReturnType<typeof gameOf>, who: number, from: number, count = 1) {
  for (let pair = from; pair < from + count; pair += 1) {
    expect(game.take(who, pair)).toBe(true);
    wait(take + STEP);
  }
}

describe('the referee of lấy lại dép', () => {
  it('gathers, has everybody go to their post, and begins', () => {
    const { game, wait, state, of } = gameOf(3);
    expect(game.state).toBeNull();
    game.call(0);
    expect(state()).toMatchObject({ phase: 'gather', round: 0, ending: null });
    expect(of(0).role).toBe('ready');
    wait(3);
    expect(state().phase).toBe('gather');
    wait(gather - 3);
    expect(state()).toMatchObject({ phase: 'ready', round: 1, basket: [], appetite: 0 });
    // Nothing can be done yet but to take one's post.
    game.post(0, 'lures');
    expect([of(0).role, game.wave(0)]).toEqual(['lures', false]);
    wait(ready);
    expect(state().phase).toBe('heist');
    expect(game.left).toBeGreaterThan(heist - 1);
  });

  it('waits for nobody once all of them want to play, or one of them says so twice', () => {
    const all = gameOf(2);
    all.game.call(0);
    all.wait(1);
    expect(all.state().phase).toBe('gather');
    all.game.call(1);
    all.wait(0.6);
    expect(all.state().phase).toBe('ready');

    const hasty = gameOf(5);
    hasty.game.call(0);
    hasty.game.call(0);
    hasty.wait(0.6);
    expect(hasty.state().phase).toBe('ready');
  });

  it('sends two children along with somebody who is alone, and with nobody else', () => {
    const alone = gameOf();
    alone.open({ 0: 'sneaks' });
    expect(alone.state().players.map(({ who }) => who)).toEqual([0, LI, ROM]);
    expect(alone.state().players.filter(({ who }) => isHelper(who))).toHaveLength(HELPER_COUNT);
    expect(alone.state().goal).toBe(goal.first);

    const three = gameOf(3);
    three.open({ 0: 'sneaks', 1: 'lures', 2: 'watches' });
    expect(three.state().players.map(({ who }) => who)).toEqual([0, 1, 2]);
    expect(three.state().goal).toBe(goal.first + 2 * goal.each);

    const crowd = gameOf(16);
    crowd.open(Object.fromEntries(Array.from({ length: 16 }, (_, who) => [who, 'sneaks'])));
    expect(crowd.state().goal).toBe(PAIR_COUNT);
    // None of them opens a game by themselves.
    const none = gameOf();
    none.game.call(LI);
    expect(none.game.state).toBeNull();
  });

  it('has everybody do what goes with their post, and nothing else', () => {
    const { game, wait, of, open } = gameOf(3);
    open({ 0: 'sneaks', 1: 'lures', 2: 'watches' });
    const can = (who: number) => [game.wave(who), game.whistle(who), game.take(who, who)];
    expect([can(0), can(1), can(2)]).toEqual([
      [false, false, true],
      [true, false, false],
      [false, true, false],
    ]);
    // Whoever goes to another post can do what goes with that.
    game.post(2, 'sneaks');
    wait(whistle);
    expect([of(2).role, game.take(2, 5)]).toEqual(['sneaks', true]);
  });

  it('has the dogs want the fish more with every wave, less with every second, and once too much', () => {
    const { game, wait, state, open } = gameOf(2);
    open({ 0: 'lures', 1: 'sneaks' });
    expect(game.wave(0)).toBe(true);
    // Not twice at once.
    expect(game.wave(0)).toBe(false);
    expect(game.appetite).toBeCloseTo(fish.wave, 5);
    wait(1);
    expect(game.appetite).toBeCloseTo(fish.wave - fish.fades, 1);
    wait(5);
    expect(game.appetite).toBe(0);
    let waves = 1;
    while (state().bolts.count === 0) {
      wait(fish.rest + STEP);
      expect(game.wave(0)).toBe(true);
      waves += 1;
      expect(waves).toBeLessThan(12);
    }
    // It takes more than five in a row; then it is one too many, and the dogs want no more fish.
    expect(waves).toBeGreaterThan(6);
    expect(state()).toMatchObject({ bolts: { count: 1, by: 0 }, appetite: 0 });
    expect(state().waves).toEqual({ count: waves, by: 0 });
  });

  it('leaves whoever has just whistled both hands free, at the gate and by the heap', () => {
    const { game, wait, open } = gameOf(3);
    open({ 0: 'watches', 1: 'lures', 2: 'sneaks' });
    expect(game.whistle(0)).toBe(true);
    game.post(0, 'lures');
    expect(game.wave(0)).toBe(true);
    wait(fish.rest);
    game.post(0, 'sneaks');
    expect(game.take(0, 3)).toBe(true);
    // And back on the bricks they are still out of breath.
    game.post(0, 'watches');
    expect(game.whistle(0)).toBe(false);
  });

  it('gives whoever whistles time to get their breath', () => {
    const { game, wait, state, open } = gameOf(2);
    open({ 0: 'watches', 1: 'sneaks' });
    expect([game.whistle(0), game.whistle(0)]).toEqual([true, false]);
    wait(whistle - 1);
    expect(game.whistle(0)).toBe(false);
    wait(1 + STEP);
    expect(game.whistle(0)).toBe(true);
    expect(state().whistles).toEqual({ count: 2, by: 0 });
  });

  it('lets nobody have more than two pairs, nor a pair that somebody else has', () => {
    const field = gameOf(2);
    const { game, wait, of, state, open } = field;
    open({ 0: 'sneaks', 1: 'sneaks' });
    expect(game.take(0, 3)).toBe(true);
    // It takes a moment to get one out of the heap.
    expect(game.take(0, 4)).toBe(false);
    expect(game.take(1, 3)).toBe(false);
    wait(take + STEP);
    carry(field, 0, 4);
    expect([of(0).load, game.take(0, 5)]).toEqual([[3, 4], false]);
    for (const none of [-1, PAIR_COUNT, 2.5, NaN]) expect(game.take(1, none)).toBe(false);
    expect(game.unload(1)).toBe(false);
    expect(game.unload(0)).toBe(true);
    expect([of(0).load, state().basket]).toEqual([[], [3, 4]]);
    // What is in the basket lies in the heap no longer.
    expect(game.take(1, 4)).toBe(false);
  });

  it('gives points to whoever brings something, and to those who have helped with it', () => {
    const field = gameOf(4);
    const { game, wait, of, open } = field;
    open({ 0: 'sneaks', 1: 'lures', 2: 'watches', 3: 'sneaks' });
    carry(field, 0, 0, 2);
    game.wave(1);
    game.unload(0);
    const has = () => [0, 1, 2, 3].map((who) => of(who).points);
    expect(has()).toEqual([2 * points.brought, 2 * points.helped, 2 * points.helped, 0]);
    // Whoever has not waved for a while is only somebody at a gate; on the bricks one looks.
    wait(helped);
    carry(field, 3, 2);
    game.unload(3);
    expect(has()).toEqual([
      ...[2 * points.brought, 2 * points.helped],
      ...[3 * points.helped, points.brought],
    ]);
  });

  it('puts back onto the heap what somebody had when a dog got them', () => {
    const field = gameOf(2);
    const { game, of, state, open } = field;
    open({ 0: 'sneaks', 1: 'sneaks' });
    carry(field, 0, 0, 2);
    game.alarm(0);
    expect([of(0).load, state().alarms]).toEqual([[0, 1], { count: 1, by: 0 }]);
    game.bitten(0);
    expect([of(0).load, state().bites]).toEqual([[], { count: 1, by: 0 }]);
    // They are still in it, and so is what they have dropped.
    expect([of(0).role, game.take(1, 0)]).toEqual(['sneaks', true]);
  });

  it('ends with a full basket, or with time running out; and there is another round', () => {
    const field = gameOf();
    const { game, wait, state, of, open, until } = field;
    open({ 0: 'sneaks' });
    for (let pair = 0; pair < goal.first; pair += 2) {
      carry(field, 0, pair, 2);
      game.unload(0);
    }
    expect(state()).toMatchObject({ phase: 'gather', ending: 'full', goal: goal.first });
    expect(state().basket).toHaveLength(goal.first);
    expect(of(0)).toMatchObject({ role: 'waits', points: goal.first * points.brought });
    // Whoever wants another one says so, and keeps their points.
    game.call(0);
    until('ready');
    expect(state()).toMatchObject({ round: 2, ending: null, basket: [] });
    expect(state().waves).toEqual({ count: 0, by: null });
    expect(of(0).points).toBe(goal.first * points.brought);
    until('heist');
    wait(heist - 1);
    expect(state().phase).toBe('heist');
    wait(1 + STEP);
    expect(state()).toMatchObject({ phase: 'gather', ending: 'time-up' });
    // Nobody wants another one.
    wait(gather + STEP);
    expect(game.state).toBeNull();
  });

  it('has whoever comes late wait for the next round', () => {
    const { game, state, of, open, until, wait } = gameOf(3);
    open({ 0: 'sneaks', 1: 'lures' });
    game.call(2);
    expect(of(2).role).toBe('waits');
    game.post(2, 'watches');
    expect([of(2).role, game.whistle(2), game.take(2, 0)]).toEqual(['waits', false, false]);
    game.alarm(2);
    game.bitten(2);
    expect([state().alarms.count, state().bites.count]).toEqual([0, 0]);
    until('gather');
    for (const who of [0, 1, 2]) game.call(who);
    wait(0.6);
    expect(state()).toMatchObject({ phase: 'ready', goal: goal.first + 2 * goal.each });
  });

  it('goes on without whoever leaves, and is over with the last of them', () => {
    const field = gameOf(3);
    const { game, state, open } = field;
    open({ 0: 'sneaks', 1: 'lures' });
    carry(field, 0, 0, 2);
    game.quit(0);
    expect(state()).toMatchObject({ phase: 'heist', players: [{ who: 1 }] });
    // What they had lies there again.
    game.post(1, 'sneaks');
    expect(game.take(1, 0)).toBe(true);
    game.call(2);
    game.quit(1);
    // The one who waits has a game to join, but none that goes on.
    expect(state()).toMatchObject({ phase: 'gather', ending: 'broken-off' });
    game.quit(2);
    expect(game.state).toBeNull();
    game.quit(2);
    expect(game.state).toBeNull();
  });

  it('has another state only when something has changed but the time', () => {
    const { game, state, open, wait } = gameOf(2);
    open({ 0: 'lures', 1: 'sneaks' });
    const before = state();
    wait(1);
    expect(state()).toBe(before);
    game.post(0, 'lures');
    expect(state()).toBe(before);
    game.wave(0);
    expect(state()).not.toBe(before);
    expect(state().appetite).toBeCloseTo(fish.wave, 5);
  });
});

describe('what windows and rooms tell each other of it', () => {
  it('does what is asked, and takes an unknown post for none', () => {
    const { game, state, of, open } = gameOf(2);
    open({ 0: 'sneaks', 1: 'sneaks' });
    playHeist(game, { act: 'post', by: 1, what: HEIST_POSTS.indexOf('lures') });
    playHeist(game, { act: 'wave', by: 1, what: 0 });
    playHeist(game, { act: 'take', by: 0, what: 7 });
    expect([state().waves.count, of(0).load]).toEqual([1, [7]]);
    playHeist(game, { act: 'post', by: 1, what: 11 });
    expect(of(1).role).toBe('sneaks');
    playHeist(game, { act: 'unload', by: 0, what: 0 });
    expect(state().basket).toEqual([7]);
  });

  it('reads whatever it has written, and nothing else', () => {
    const field = gameOf();
    field.open({ 0: 'sneaks' });
    carry(field, 0, 0, 2);
    field.game.alarm(LI);
    const sent = JSON.parse(JSON.stringify(field.state())) as Record<string, unknown>;
    expect(readHeistState(sent)).toEqual(field.state());
    const [player] = field.state().players;
    for (const wrong of [
      ...[{ phase: 'nap' }, { ending: 'draw' }, { left: 'long' }, { left: 1e9 }, { left: null }],
      ...[{ appetite: 1.2 }, { appetite: -1 }, { appetite: null }, { round: 0.5 }, { goal: -4 }],
      ...[{ basket: [PAIR_COUNT] }, { basket: 'full' }, { basket: Array(PAIR_COUNT + 1).fill(0) }],
      ...[{ waves: null }, { bolts: 3 }, { whistles: { count: 1, by: 99 } }],
      ...[{ alarms: { count: -1, by: null } }, { bites: { count: 0 } }, { players: {} }],
      ...[{ who: 99 }, { role: 'bites' }, { points: -1 }, { load: [0, 1, 2] }, { load: null }].map(
        (change) => ({ players: [{ ...player, ...change }] }),
      ),
    ])
      expect(readHeistState({ ...sent, ...wrong }), JSON.stringify(wrong)).toBeNull();
    for (const wrong of [null, 7, 'heist', []]) expect(readHeistState(wrong)).toBeNull();

    for (const act of HEIST_ACTS)
      expect(readHeistRequest({ act, by: ROM, what: 3 })).toEqual({ act, by: ROM, what: 3 });
    const asked = { act: 'take' as HeistAct, by: 0, what: 0 };
    for (const wrong of [
      ...[{ act: 'kick' }, { act: 'constructor' }, { by: -1 }, { by: ROM + 1 }, { by: '0' }],
      ...[{ what: PAIR_COUNT }, { what: 0.5 }, { what: undefined }],
    ])
      expect(readHeistRequest({ ...asked, ...wrong }), JSON.stringify(wrong)).toBeNull();
  });
});
