import { describe, expect, it } from 'vitest';
import { GIFTS } from '../../src/data/feast';
import { CREEL_ROOM, FISH_IDS, FISH_PRICES, GIFT_PRICES } from '../../src/data/work';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { Purse, type Pay } from '../../src/game/systems/Purse';
import { EMPTY_PURSE, NO_JOBS } from '../../src/game/save/saveSchema';

const listening = () => {
  const pays: (Pay | null)[] = [];
  return { pays, purse: new Purse((pay) => pays.push(pay)) };
};

describe('the purse', () => {
  it('is empty to begin with, and fills with what is earned', () => {
    const { purse, pays } = listening();
    expect([purse.money, purse.fish, purse.gift, purse.isEmpty]).toEqual([0, 0, null, true]);
    purse.earn('delivery', 18_000);
    purse.earn('tea', 0);
    purse.earn('tea', -5_000);
    expect([purse.money, purse.isEmpty]).toEqual([18_000, false]);
    expect(pays).toEqual([{ work: 'delivery', amount: 18_000 }]);
  });

  it('holds so many fish, and sells them all at once, each for its price', () => {
    const { purse, pays } = listening();
    const caught = Array.from(
      { length: CREEL_ROOM },
      (_, index) => FISH_IDS[index % FISH_IDS.length] ?? 'ro',
    );
    for (const fish of caught) expect(purse.keep(fish)).toBe(true);
    // There is no room for another one.
    expect([purse.keep('tom'), purse.fish]).toEqual([false, CREEL_ROOM]);
    const worth = caught.reduce((sum, fish) => sum + FISH_PRICES[fish], 0);
    expect(purse.worth).toBe(worth);
    pays.length = 0;
    expect(purse.sellFish()).toBe(worth);
    expect([purse.money, purse.fish, purse.worth]).toEqual([worth, 0, 0]);
    expect(pays).toEqual([{ work: 'fish', amount: worth }]);
    expect([purse.sellFish(), purse.money]).toEqual([0, worth]);
  });

  it('pays for a gift only with what is in it, and gets change for a cheaper one', () => {
    const { purse } = listening();
    expect([purse.buy('fruit', GIFT_PRICES.fruit), purse.gift]).toEqual([false, null]);
    purse.earn('planting', GIFT_PRICES.fruit);
    expect([purse.buy('fruit', GIFT_PRICES.fruit), purse.money]).toEqual([true, 0]);
    const change = GIFT_PRICES.flowers - GIFT_PRICES.fruit;
    expect(purse.buy('flowers', change)).toBe(true);
    expect([purse.money, purse.gift]).toEqual([-change, 'flowers']);
    purse.give();
    expect(purse.gift).toBeNull();
  });

  it('comes back from a save as it was, whatever nonsense that holds', () => {
    const { purse, pays } = listening();
    purse.earn('tea', 42_000);
    purse.keep('loc');
    purse.keep('loc');
    purse.buy('sweets', 0);
    purse.note({ tea: 3, planted: true });
    const again = listening();
    again.purse.restore(purse.save());
    expect(again.purse.save()).toEqual(purse.save());
    expect(again.pays).toEqual([]);
    expect(pays.length).toBeGreaterThan(0);
    // An old boot, a thousand prawns, a gift nobody sells.
    again.purse.restore({
      ...EMPTY_PURSE,
      money: 1e15,
      fish: { boot: 4, tom: 1_000 },
      giftId: 'boot',
    });
    expect(again.purse.fish).toBe(CREEL_ROOM);
    expect([again.purse.gift, again.purse.money < 1e9]).toEqual([null, true]);
    again.purse.restore(EMPTY_PURSE);
    expect(again.purse.isEmpty).toBe(true);
  });

  it('remembers what has been begun until it is paid for', () => {
    const { purse, pays } = listening();
    purse.note({ parcelFor: 'hall', dented: true });
    purse.note({ planted: true });
    expect([purse.isEmpty, pays]).toEqual([false, [null, null]]);
    purse.earn('delivery', 12_000);
    expect(purse.jobs).toEqual({ ...NO_JOBS, planted: true });
    purse.earn('planting', 35_000);
    expect(purse.jobs).toEqual(NO_JOBS);
  });

  it('has prices that an afternoon of odd jobs pays for', () => {
    for (const gift of GIFTS) {
      expect(GIFT_PRICES[gift]).toBeGreaterThanOrEqual(20_000);
      expect(GIFT_PRICES[gift]).toBeLessThanOrEqual(80_000);
    }
  });
});

describe('money and progress', () => {
  it('is told as news and shown beside the score, which it is no part of', () => {
    const progress = new ProgressSystem();
    const { score } = progress.getSnapshot();
    progress.purse.earn('delivery', 25_000);
    progress.purse.keep('ro');
    expect(progress.getSnapshot()).toMatchObject({ money: 25_000, fish: 1, score, started: true });
  });
});
