import { describe, expect, it } from 'vitest';
import {
  FIRST_RAIDER,
  GRANNY,
  RAID_RULES,
  RAIDER_COUNT,
  RaidGame,
  RIPE_COUNT,
  type RaidRole,
} from '../../shared/gardenRaid';

const begin = (present: number): RaidGame => new RaidGame({ present: () => present });

/** Lets time pass until the game is in another phase. */
function pass(game: RaidGame): void {
  const before = game.state?.phase;
  for (let step = 0; step < 20_000 && game.state?.phase === before; step += 1) game.update(0.02);
}

const roleOf = (game: RaidGame, who: number): RaidRole | undefined =>
  game.state?.players.find((player) => player.who === who)?.role;
const pointsOf = (game: RaidGame, who: number): number =>
  game.state?.players.find((player) => player.who === who)?.points ?? -1;
const kids = Array.from({ length: RAIDER_COUNT }, (_, index) => FIRST_RAIDER + index);
const guardsOf = (game: RaidGame): number[] =>
  (game.state?.players ?? []).filter(({ role }) => role === 'guards').map(({ who }) => who);

/** Picks so many, one after the other, and brings them to the basket. */
function bring(game: RaidGame, who: number, spots: readonly number[]): void {
  for (const spot of spots) {
    expect(game.pick(who, spot)).toBe(true);
    game.update(RAID_RULES.pick + 0.01);
  }
  expect(game.unload(who)).toBe(true);
}

describe('hái trộm rau, alone', () => {
  it('begins at once, with three children along and bà Tám nodding off', () => {
    const game = begin(1);
    expect(game.state).toBeNull();
    game.call(0);
    expect(game.left).toBeLessThan(1);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'doze', round: 1, basket: 0 });
    expect(roleOf(game, 0)).toBe('picks');
    for (const kid of kids) expect(roleOf(game, kid)).toBe('picks');
    expect(guardsOf(game)).toEqual([GRANNY]);
    const { person, kid } = RAID_RULES.share;
    expect(game.state?.goal).toBe(person + kid * RAIDER_COUNT);
    // Nothing is picked before everybody may go in.
    expect(game.pick(0, 3)).toBe(false);
    pass(game);
    expect(game.state?.phase).toBe('raid');
  });

  it('is won with a full basket, armful by armful', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    expect(game.pick(0, 0)).toBe(true);
    // One thing after the other, and nothing twice.
    expect(game.pick(0, 1)).toBe(false);
    game.update(RAID_RULES.pick + 0.01);
    expect(game.pick(0, 0)).toBe(false);
    expect(game.pick(0, RIPE_COUNT)).toBe(false);
    expect(game.pick(0, 1)).toBe(true);
    game.update(RAID_RULES.pick + 0.01);
    expect(game.pick(0, 2)).toBe(true);
    game.update(RAID_RULES.pick + 0.01);
    expect(game.pick(0, 3), 'both arms full').toBe(false);
    expect(game.state).toMatchObject({ bare: [0, 1, 2], basket: 0 });
    expect(game.unload(0)).toBe(true);
    expect(game.unload(0), 'nothing left to put in').toBe(false);
    expect(game.state).toMatchObject({ basket: 3 });
    const [first = 0, second = 0, third = 0] = kids;
    bring(game, first, [4, 5, 6]);
    bring(game, second, [7, 8, 9]);
    expect(game.state?.phase).toBe('raid');
    bring(game, third, [10, 11, 12]);
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'full', basket: 12, bare: [] });
    expect(pointsOf(game, 0)).toBe(3);
    expect(pointsOf(game, GRANNY)).toBe(0);
    // The points stay for the next round, and the basket is empty again.
    game.call(0);
    game.call(0);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'doze', round: 2, basket: 0, ending: null });
    expect(pointsOf(game, 0)).toBe(3);
  });

  it('lets somebody who was caught go on once they have been back at the basket', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    game.pick(0, 4);
    expect(game.catch(GRANNY, FIRST_RAIDER)).toBe(true);
    expect(game.catch(GRANNY, 0)).toBe(true);
    expect(game.catch(GRANNY, 0), 'nobody is caught twice').toBe(false);
    expect(game.state).toMatchObject({ caught: 0, catches: 2 });
    expect(game.state?.players.find(({ who }) => who === 0)).toMatchObject({
      role: 'sorry',
      load: [],
    });
    expect(game.pick(0, 5)).toBe(false);
    expect(game.unload(0)).toBe(true);
    expect([roleOf(game, 0), game.state?.basket]).toEqual(['picks', 0]);
    game.update(RAID_RULES.pick + 0.01);
    expect(game.pick(0, 5)).toBe(true);
    // Where something was picked, something else is ripe after a while.
    expect(game.state?.bare).toEqual([4, 5]);
    game.update(RAID_RULES.regrow - RAID_RULES.pick);
    expect(game.state?.bare).toEqual([5]);
    pass(game);
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'time-up' });
    const { caught, kept } = RAID_RULES.points;
    expect(pointsOf(game, GRANNY)).toBe(caught * 2 + kept);
  });

  it('is over when nobody wants another round, or the player goes', () => {
    const game = begin(1);
    game.call(0);
    pass(game);
    pass(game);
    pass(game);
    expect(roleOf(game, 0)).toBe('waits');
    pass(game);
    expect(game.state).toBeNull();
    game.call(0);
    pass(game);
    expect(game.state?.round).toBe(1);
    game.quit(0);
    expect(game.state).toBeNull();
  });
});

describe('hái trộm rau, with others', () => {
  it('has one of them watch, by turns, and nobody of the village', () => {
    const game = begin(3);
    game.call(0);
    game.call(1);
    expect(game.left).toBeGreaterThan(5);
    game.call(2);
    expect(game.left).toBeLessThan(1);
    const watched: number[] = [];
    for (let round = 0; round < 3; round += 1) {
      pass(game);
      const guards = guardsOf(game);
      expect(guards).toHaveLength(1);
      watched.push(...guards);
      expect(game.state?.players.map(({ who }) => who).sort()).toEqual([0, 1, 2]);
      expect(game.state?.goal).toBe(RAID_RULES.share.person * 2);
      pass(game);
      pass(game);
      for (const who of [0, 1, 2]) game.call(who);
    }
    expect(watched.sort()).toEqual([0, 1, 2]);
  });

  it('has two of them watch over a crowd', () => {
    const game = begin(8);
    for (let who = 0; who < 8; who += 1) game.call(who);
    pass(game);
    expect(guardsOf(game)).toHaveLength(2);
  });

  it('has whoever comes later wait, and breaks off when nobody is left to watch', () => {
    const game = begin(4);
    game.call(0);
    game.call(1);
    pass(game);
    pass(game);
    game.call(2);
    expect(roleOf(game, 2)).toBe('waits');
    expect(game.pick(2, 0)).toBe(false);
    // Only whoever watches catches anybody, and only whoever picks.
    expect(game.catch(1, 0)).toBe(false);
    expect(game.catch(0, 2)).toBe(false);
    expect(guardsOf(game)).toEqual([0]);
    game.quit(0);
    expect(game.state).toMatchObject({ phase: 'gather', ending: 'broken-off' });
    expect(game.state?.players.map(({ who }) => who)).toEqual([1, 2]);
  });
});
