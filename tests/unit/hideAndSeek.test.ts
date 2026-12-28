import { describe, expect, it } from 'vitest';
import {
  FIRST_KID,
  HIDE_RULES,
  HideGame,
  KID_COUNT,
  readHideRequest,
  readHideState,
  type HideRole,
} from '../../shared/hideAndSeek';
import { createRandom } from '../../src/utils/createRandom';

/** A game with so many people about, any of whom may play. */
function begin(present: number): HideGame {
  return new HideGame({ random: createRandom(5), present: () => present });
}

/** Lets time pass until the game is in another phase. */
function pass(game: HideGame): void {
  const before = game.state?.phase;
  for (let step = 0; step < 20_000 && game.state?.phase === before; step += 1) game.update(0.02);
}

const roleOf = (game: HideGame, who: number): HideRole | undefined =>
  game.state?.players.find((player) => player.who === who)?.role;
const pointsOf = (game: HideGame, who: number): number =>
  game.state?.players.find((player) => player.who === who)?.points ?? -1;
const kids = Array.from({ length: KID_COUNT }, (_, index) => FIRST_KID + index);

describe('hide and seek alone', () => {
  it('begins at once, with four children hiding from the player', () => {
    const game = begin(1);
    expect(game.state).toBeNull();
    game.call(0);
    expect(game.left).toBeLessThan(1);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'count', round: 1 });
    expect(roleOf(game, 0)).toBe('seeks');
    for (const kid of kids) expect(roleOf(game, kid)).toBe('hides');
    expect(game.left).toBeCloseTo(HIDE_RULES.count.kids, 0);
    pass(game);
    expect(game.state?.phase).toBe('seek');
  });

  it('is won once all of them are found, and costs time for everybody who was not hiding', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    // Nobody is found while the eyes are still shut.
    expect(game.find(0, FIRST_KID)).toBe(false);
    pass(game);
    const { left } = game;
    expect(game.find(0, null)).toBe(false);
    expect(game.left).toBeCloseTo(left - HIDE_RULES.miss, 5);
    for (const kid of kids) {
      expect(game.find(0, kid)).toBe(true);
      // Nobody is found twice.
      expect(game.find(0, kid)).toBe(false);
    }
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'all-found', safe: [] });
    expect(pointsOf(game, 0)).toBe(KID_COUNT * HIDE_RULES.points.found);
  });

  it('has a child of the village seek in every other round', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'time-up' });
    expect(game.state?.safe).toEqual(kids);
    game.call(0);
    pass(game);
    const seeker = game.state?.players.find(({ role }) => role === 'seeks')?.who ?? 0;
    expect(seeker).toBeGreaterThanOrEqual(FIRST_KID);
    expect(roleOf(game, 0)).toBe('hides');
    expect(game.left).toBeCloseTo(HIDE_RULES.count.people, 0);
    pass(game);
    // It is after the player: once they are found the round is over, whoever else still hides.
    expect(game.find(seeker, 0)).toBe(true);
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'all-found', caught: 0 });
    game.call(0);
    pass(game);
    expect(roleOf(game, 0)).toBe('seeks');
  });

  it('is over when nobody wants another round', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    pass(game);
    expect(game.state?.phase).toBe('gather');
    pass(game);
    expect(game.state).toBeNull();
  });
});

describe('hide and seek in a room', () => {
  it('waits for the others, and not once everybody has come', () => {
    const game = begin(3);
    game.call(1);
    expect(game.left).toBe(HIDE_RULES.gather);
    game.call(0);
    expect(game.left).toBe(HIDE_RULES.gather);
    game.call(2);
    expect(game.left).toBeLessThan(1);
    pass(game);
    // Three children fill it up to six.
    expect(game.state?.players).toHaveLength(HIDE_RULES.enough);
    expect(game.state?.players.filter(({ role }) => role === 'seeks')).toHaveLength(1);
  });

  it('begins before that for whoever says it twice, with those who are there', () => {
    const game = begin(3);
    game.call(1);
    game.call(2);
    game.call(1);
    pass(game);
    expect(game.state?.phase).toBe('count');
    expect(roleOf(game, 0)).toBeUndefined();
    // Whoever comes too late is in the next round.
    game.call(0);
    expect(roleOf(game, 0)).toBe('waits');
  });

  it('lets whoever was found help, and has the first of them seek next', () => {
    const game = begin(3);
    for (const who of [0, 1, 2]) game.call(who);
    pass(game);
    pass(game);
    expect(roleOf(game, 0)).toBe('seeks');
    expect(game.find(1, 2)).toBe(false);
    expect(game.find(0, 2)).toBe(true);
    expect(roleOf(game, 2)).toBe('found');
    expect(game.find(2, 1)).toBe(true);
    expect(pointsOf(game, 2)).toBe(HIDE_RULES.points.found);
    pass(game);
    for (const who of [0, 1, 2]) game.call(who);
    pass(game);
    expect(roleOf(game, 2)).toBe('seeks');
    // The points of all rounds count.
    expect(pointsOf(game, 2)).toBe(HIDE_RULES.points.found);
  });

  it('pays for a toot, though not for one right after another, and for not being found', () => {
    const game = begin(2);
    game.call(0);
    game.call(1);
    pass(game);
    expect(game.toot(1)).toBe(false);
    pass(game);
    expect(game.toot(1)).toBe(true);
    expect(game.toot(1)).toBe(false);
    expect(game.toot(0)).toBe(false);
    for (let step = 0; step < 60; step += 1) game.update(0.1);
    expect(game.toot(1)).toBe(true);
    expect(game.state?.players.find(({ who }) => who === 1)?.toots).toBe(2);
    pass(game);
    expect(game.state?.ending).toBe('time-up');
    expect(game.state?.safe).toContain(1);
    expect(pointsOf(game, 1)).toBe(2 * HIDE_RULES.points.whistle + HIDE_RULES.points.safe);
  });

  it('breaks off when whoever seeks goes away, and closes with the last one', () => {
    const game = begin(2);
    game.call(0);
    game.call(1);
    pass(game);
    game.quit(0);
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'broken-off' });
    game.quit(1);
    expect(game.state).toBeNull();
  });
});

describe('what is said of the game over the wire', () => {
  it('survives the way there and back', () => {
    const game = begin(2);
    game.call(0);
    game.call(1);
    pass(game);
    const { state } = game;
    expect(readHideState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(readHideRequest({ act: 'find', by: 1, whom: FIRST_KID })).toEqual({
      act: 'find',
      by: 1,
      whom: FIRST_KID,
    });
  });

  it('is not taken for anything else', () => {
    const good = { act: 'find', by: 1, whom: null };
    expect(readHideRequest(good)).not.toBeNull();
    expect(readHideRequest({ ...good, act: 'win' })).toBeNull();
    expect(readHideRequest({ ...good, by: -1 })).toBeNull();
    expect(readHideRequest({ ...good, whom: 1e3 })).toBeNull();
    const state = {
      ...{ phase: 'seek', left: 4, round: 1, seed: 7, caught: null, ending: null, safe: [] },
      players: [{ who: 0, role: 'seeks', points: 0, toots: 0 }],
    };
    expect(readHideState(state)).not.toBeNull();
    expect(readHideState({ ...state, phase: 'sleep' })).toBeNull();
    expect(readHideState({ ...state, left: '4' })).toBeNull();
    expect(readHideState({ ...state, players: [{ who: 0, role: 'cheats' }] })).toBeNull();
    expect(readHideState({ ...state, safe: ['me'] })).toBeNull();
    expect(readHideState(null)).toBeNull();
  });
});
