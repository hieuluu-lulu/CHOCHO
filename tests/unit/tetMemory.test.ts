import { describe, expect, it } from 'vitest';
import { PHRASE_COUNT } from '../../shared/village';
import { MISSIONS } from '../../src/data/missions';
import { OUTFITS } from '../../src/data/outfits';
import { PASTIME_IDS } from '../../src/data/pastimes';
import { PHRASES } from '../../src/data/phrases';
import {
  currentVersion,
  EMPTY_PROGRESS,
  EMPTY_PURSE,
  readSave,
} from '../../src/game/save/saveSchema';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { Purse, type Pay } from '../../src/game/systems/Purse';
import { PASTIME_LESSONS } from '../../src/scenes/PastimeStage';

describe('lì xì', () => {
  it('comes once a day from everybody, and from all of them again on the next', () => {
    const pays: (Pay | null)[] = [];
    const purse = new Purse((pay) => pays.push(pay));
    purse.wish(3, 162, 10_000);
    purse.wish(3, 162, 10_000);
    purse.wish(3, 793, 5_000);
    expect(purse.money).toBe(15_000);
    expect(pays).toEqual([
      { work: 'lixi', amount: 10_000 },
      { work: 'lixi', amount: 5_000 },
    ]);
    expect([purse.hasWished(3, 162), purse.hasWished(4, 162)]).toEqual([true, false]);
    purse.wish(4, 162, 10_000);
    expect(purse.money).toBe(25_000);
    expect(purse.hasWished(4, 793)).toBe(false);
  });

  it('is kept in the save, which without it is as good as ever', () => {
    const progress = new ProgressSystem();
    progress.clock.restore({ day: 3, time: 200 });
    progress.purse.wish(3, 162, 10_000);
    const saved = { ...EMPTY_PURSE, ...progress.purse.save() };
    expect(saved.wished).toEqual({ day: 3, to: [162] });
    const again = new Purse(() => undefined);
    again.restore(saved);
    expect([again.money, again.hasWished(3, 162)]).toEqual([10_000, true]);
    again.restore(EMPTY_PURSE);
    expect([again.money, again.hasWished(3, 162)]).toEqual([0, false]);
    expect(again.save()).toEqual(EMPTY_PURSE);
  });

  it('is read with care: what is no number of anybody is left out', () => {
    const withWishes = (wished: unknown): unknown => {
      const progress = { ...EMPTY_PROGRESS, purse: { ...EMPTY_PURSE, wished } };
      const read = readSave(JSON.stringify({ version: currentVersion(), progress }));
      return 'progress' in read ? read.progress.purse.wished : read.status;
    };
    expect(withWishes({ day: 2, to: [162, 'bà Tám', -4, 793] })).toEqual({
      ...{ day: 2, to: [162, 793] },
    });
    expect(withWishes('everybody')).toBeUndefined();
    expect(withWishes(undefined)).toBeUndefined();
  });
});

describe('what there is at Tết', () => {
  it('has a mission that asks for all three, and clothes for it', () => {
    const mission = MISSIONS.find(({ id }) => id === 'new-year');
    const { wish, cake, lion } = PASTIME_LESSONS;
    expect(mission?.goal).toMatchObject({ lessons: [wish, cake, lion] });
    for (const id of ['wish', 'cake', 'lion'] as const) expect(PASTIME_IDS).toContain(id);
    expect(OUTFITS.some(({ id }) => id === 'new-year')).toBe(true);
  });

  it('has a phrase of its own, which comes last so that the others keep their numbers', () => {
    expect(PHRASES).toHaveLength(PHRASE_COUNT);
    expect(PHRASES.at(-1)).toMatchObject({ id: 'new-year', season: 'tet' });
    expect(PHRASES.filter((phrase) => 'season' in phrase)).toHaveLength(1);
  });
});
