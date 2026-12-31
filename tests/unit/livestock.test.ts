import { describe, expect, it } from 'vitest';
import { CAGE_LOOKS, YARD_LOOKS } from '../../shared/village';
import {
  BREEDS,
  BROOD_NIGHTS,
  cageCode,
  cageFrom,
  EGG_ROOM,
  EMPTY_YARD,
  NEST_ROOM,
  STOCK_CONFIG,
  STOCK_IDS,
  yardCode,
  yardFrom,
  type YardLook,
} from '../../src/data/livestock';
import {
  currentVersion,
  EMPTY_PROGRESS,
  NO_STOCK,
  readSave,
  type SavedStock,
} from '../../src/game/save/saveSchema';
import { SaveStore } from '../../src/game/save/SaveStore';
import { Livestock } from '../../src/game/systems/Livestock';
import { escapee } from '../../src/game/systems/pigEscape';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { createRandom } from '../../src/utils/createRandom';
import { createFakeStorage } from './fakeStorage';
import { farmyard } from './stockYard';

/** The same animals, loaded again on the same day. */
function reload(livestock: Livestock, day: number): Livestock {
  const saved = JSON.parse(JSON.stringify(livestock.save())) as SavedStock;
  const next = new Livestock(() => day);
  next.restore(saved);
  return next;
}

/** A yard full of everything, five days on. */
function fullYard() {
  const yard = farmyard();
  yard.keep('chicken', 5);
  yard.keep('duck', 5);
  yard.keep('pig');
  yard.keep('pig');
  yard.raise(5);
  return yard;
}

describe('growing up', () => {
  it('takes as many days on which they were fed as the breed says', () => {
    const { livestock, keep, raise } = farmyard();
    for (const id of STOCK_IDS) keep(id);
    for (let day = 0; day <= 5; day += 1) {
      for (const id of STOCK_IDS) {
        const { half, grown } = BREEDS[id];
        const growth = day >= grown ? 'grown' : day >= half ? 'half' : 'young';
        expect([id, day, livestock.growth(id, 0)]).toEqual([id, day, growth]);
        expect(livestock.nightsLeft(id, 0)).toBe(Math.max(grown - day, 0));
      }
      raise(1);
    }
  });

  it('stands still on days on which nobody feeds them, and nothing worse ever happens', () => {
    const { livestock, calendar, keep } = farmyard();
    keep('duck', 2);
    calendar.day += 1;
    expect([livestock.growth('duck', 0), livestock.isHungry('duck')]).toEqual(['young', true]);
    expect(livestock.feed('duck')).toBe(true);
    expect(livestock.feed('duck')).toBe(false);
    // Away for a week: they are as they were on the day after that meal.
    calendar.day += 7;
    expect(livestock.nightsLeft('duck', 0)).toBe(2);
    expect(livestock.count('duck')).toBe(2);
    calendar.day += 1;
    expect(livestock.nightsLeft('duck', 0)).toBe(2);
  });

  it('is not sped up by loading the game again', () => {
    const { livestock, calendar, keep } = farmyard();
    keep('chicken');
    livestock.feed('chicken');
    calendar.day += 1;
    let now = reload(livestock, calendar.day);
    for (let time = 0; time < 3; time += 1) now = reload(now, calendar.day);
    expect(now.nightsLeft('chicken', 0)).toBe(2);
    expect(now.feed('chicken')).toBe(true);
    expect(reload(now, calendar.day).feed('chicken')).toBe(false);
  });

  it('makes a cock of one chicken in four, and one cannot tell before he is grown', () => {
    const { livestock, keep, raise } = farmyard();
    keep('chicken', 5);
    expect(livestock.look.pens.chicken.animals.some((each) => each?.cock)).toBe(false);
    raise(3);
    const cocks = livestock.look.pens.chicken.animals.map((each) => each?.cock);
    expect(cocks).toEqual([false, false, true, false, false]);
  });
});

describe('eggs', () => {
  it('are laid over the night after a meal, one by each grown hen and duck', () => {
    const { livestock, calendar, keep, raise } = farmyard();
    keep('chicken', 5);
    keep('duck', 2);
    raise(3);
    expect(livestock.look.pens.chicken.eggs).toBe(0);
    raise(1);
    // The cock lays none.
    expect(livestock.look.pens.chicken.eggs).toBe(4);
    expect(livestock.look.pens.duck.eggs).toBe(2);
    calendar.day += 1;
    expect(livestock.look.pens.duck.eggs).toBe(2);
    raise(5);
    expect(livestock.look.pens.duck.eggs).toBe(NEST_ROOM);
  });

  it('go into the basket, as many as fit, and are sold once', () => {
    const { livestock, keep, raise } = farmyard();
    keep('duck', 5);
    raise(4);
    let gathered = 0;
    for (let day = 0; day < 6; day += 1) {
      gathered += livestock.gather('duck');
      raise(1);
    }
    expect(gathered).toBe(EGG_ROOM);
    expect(livestock.gather('duck')).toBe(0);
    expect(livestock.worth).toBe(EGG_ROOM * BREEDS.duck.egg);
    expect(livestock.sell()).toBe(EGG_ROOM * BREEDS.duck.egg);
    expect([livestock.produce, livestock.sell()]).toEqual([0, 0]);
  });

  it('are chicks two nights after they were left under a hen', () => {
    const { livestock, keep, raise } = farmyard();
    keep('chicken', 2);
    raise(4);
    expect(livestock.broodable).toBe(2);
    expect(livestock.brood()).toBe(2);
    expect([livestock.look.brood, livestock.brooder, livestock.broodNights]).toEqual([
      ...[2, 0, BROOD_NIGHTS],
    ]);
    // Places are kept for them, and she stays where she is.
    expect(livestock.roomFor('chicken')).toBe(1);
    expect(livestock.catch('chicken', 0)).toBe(false);
    expect(livestock.broodable).toBe(0);
    raise(1);
    expect([livestock.count('chicken'), livestock.broodNights]).toEqual([2, 1]);
    raise(1);
    expect([livestock.count('chicken'), livestock.look.brood]).toEqual([4, 0]);
    expect(livestock.growth('chicken', 2)).toBe('young');
  });
});

describe('the bamboo cage', () => {
  it('has room for one kind at a time, and no more than fit in behind the house', () => {
    const { livestock, keep } = farmyard();
    keep('chicken', 3);
    expect(livestock.buy('chicken') && livestock.buy('chicken')).toBe(true);
    expect(livestock.buy('chicken')).toBe(false);
    expect(livestock.buy('duck')).toBe(false);
    expect(livestock.open()).toEqual([3, 4]);
    expect([livestock.cage, livestock.open()]).toEqual([null, []]);
  });

  it('takes two grown fowls, but no grown pig', () => {
    const { livestock } = fullYard();
    expect([0, 1, 2].map((slot) => livestock.catch('duck', slot))).toEqual([true, true, false]);
    expect(livestock.catch('pig', 0)).toBe(false);
    expect(livestock.give()).toBe(2 * BREEDS.duck.worth);
    expect(livestock.give()).toBe(0);
    expect([livestock.givePig(0), livestock.givePig(0)]).toEqual([BREEDS.pig.worth, 0]);
  });
});

describe('what others see of it', () => {
  it('goes there and back as one number', () => {
    const random = createRandom(5);
    const { livestock, calendar, keep } = farmyard();
    for (let turn = 0; turn < 60; turn += 1) {
      const id = STOCK_IDS[Math.floor(random() * STOCK_IDS.length)] ?? 'pig';
      if (random() < 0.5) keep(id);
      if (random() < 0.7) livestock.feed(id);
      if (random() < 0.3) livestock.wash();
      if (random() < 0.2) livestock.brood();
      if (random() < 0.5) calendar.day += 1;
      const { code, look } = livestock;
      expect(code).toBeLessThan(YARD_LOOKS);
      expect(yardFrom(code)).toEqual(look);
      expect(yardCode(yardFrom(code))).toBe(code);
    }
  });

  it('is an empty yard for a number that is none, and never something broken', () => {
    for (const code of [0, -1, 0.5, NaN, Infinity]) expect(yardFrom(code)).toBe(EMPTY_YARD);
    const most: YardLook = yardFrom(YARD_LOOKS - 1);
    for (const id of STOCK_IDS) expect(most.pens[id].animals).toHaveLength(BREEDS[id].room);
  });

  it('is who sits in the cage as well', () => {
    for (let code = 0; code < CAGE_LOOKS; code += 1) expect(cageCode(cageFrom(code))).toBe(code);
    for (const code of [CAGE_LOOKS, -1, 0.5]) expect(cageFrom(code)).toBeNull();
  });
});

describe('a pig that gets out', () => {
  it('is one that is at least half grown, now and then, and the day alone decides', () => {
    const days = Array.from({ length: 60 }, (_, day) => day + 1);
    expect(days.every((day) => escapee(day, 0, []) === null)).toBe(true);
    let last = 0;
    const out: number[] = [];
    for (const day of days) {
      const which = escapee(day, last, [0, 1]);
      expect(escapee(day, last, [0, 1])).toBe(which);
      if (which === null) continue;
      if (last > 0) expect(day - last).toBeGreaterThanOrEqual(STOCK_CONFIG.escape.every);
      last = day;
      out.push(which);
    }
    // The first one is bound to try, and both have their turns.
    expect(escapee(1, 0, [1])).toBe(1);
    expect(out.length).toBeGreaterThan(10);
    expect(out.length).toBeLessThan(30);
    expect(new Set(out).size).toBe(2);
  });

  it('does not get out twice a day, also after the game was loaded again', () => {
    const { livestock, calendar, keep, raise } = farmyard();
    keep('pig');
    expect(livestock.restless).toBeNull();
    raise(2);
    expect(livestock.restless).toBe(0);
    livestock.escaped();
    expect(livestock.restless).toBeNull();
    expect(reload(livestock, calendar.day).restless).toBeNull();
  });
});

describe('the save', () => {
  it('has all of it, and gives it back as it was', () => {
    const { livestock, calendar } = fullYard();
    livestock.gather('duck');
    livestock.brood();
    livestock.wash();
    livestock.catch('duck', 1);
    livestock.escaped();
    const next = reload(livestock, calendar.day);
    expect(next.save()).toEqual(livestock.save());
    expect([next.code, next.cage, next.worth]).toEqual([
      ...[livestock.code, livestock.cage, livestock.worth],
    ]);
  });

  it('stays small with everything in it, and is hardly there without', () => {
    const { livestock } = fullYard();
    for (const id of ['chicken', 'duck'] as const) livestock.gather(id);
    expect(JSON.stringify(livestock.save()).length).toBeLessThan(900);
    expect(new Livestock(() => 4).save()).toMatchObject({ pens: {}, basket: {}, cage: null });
  });

  it('of version 8, from before there was a yard, has nobody in it yet', () => {
    const { stock, ...before } = { ...EMPTY_PROGRESS, purse: { ...EMPTY_PROGRESS.purse } };
    expect(stock).toEqual(NO_STOCK);
    const text = JSON.stringify({ version: 8, updatedAt: 3, progress: before });
    expect(readSave(text)).toEqual({ status: 'ok', progress: { ...before, stock: NO_STOCK } });
    expect(currentVersion()).toBe(9);
  });

  it.each([
    ['no list', 'nonsense'],
    ['pens that are none', { ...NO_STOCK, pens: { chicken: 5, pig: { animals: 'two' } } }],
    [
      'animals that are none',
      { ...NO_STOCK, pens: { duck: { animals: [{ grown: -4 }, 7], fedOn: 'x', eggs: 1.5 } } },
    ],
    ['a cage that is none', { ...NO_STOCK, cage: { id: 3, animals: null } }],
  ])('with %s in it is mended, and the rest of it is kept', (_, stock) => {
    const progress = { ...EMPTY_PROGRESS, discoveredPlaceIds: ['shop'], stock };
    const read = readSave(JSON.stringify({ version: 9, updatedAt: 3, progress }));
    expect(read.status).toBe('repaired');
    if (read.status !== 'repaired') return;
    expect(read.progress.discoveredPlaceIds).toEqual(['shop']);
    const livestock = new Livestock(() => 3);
    livestock.restore(read.progress.stock);
    expect(livestock.isEmpty).toBe(true);
  });

  it('that says too much is taken at no more than there is room for', () => {
    const many = Array.from({ length: 40 }, () => ({ grown: 99, cock: false }));
    const livestock = new Livestock(() => 3);
    livestock.restore({
      ...NO_STOCK,
      pens: {
        chicken: { animals: many, fedOn: 2, eggs: 500 },
        pig: { animals: many, fedOn: 2, eggs: 9 },
        dragon: { animals: many, fedOn: 2, eggs: 9 },
      },
      basket: { chicken: 400, duck: 400, dragon: 3 },
      cage: { id: 'chicken', grown: false, animals: many },
      ...{ brood: 77, broodSince: 2, day: 3 },
    });
    expect([livestock.count('chicken'), livestock.count('pig')]).toEqual([5, 2]);
    expect(livestock.look.pens.pig.eggs).toBe(0);
    expect(livestock.produce).toBe(EGG_ROOM);
    expect(livestock.look.brood).toBeLessThanOrEqual(3);
    expect(livestock.cage).toBeNull();
    expect(livestock.code).toBeLessThan(YARD_LOOKS);
    expect(yardFrom(livestock.code)).toEqual(livestock.look);
  });

  it('is written with the progress of a player, and read with it', () => {
    const { storage } = createFakeStorage({});
    const progress = new ProgressSystem({ store: new SaveStore(storage, () => 5) });
    const { livestock } = progress;
    livestock.buy('duck');
    livestock.open();
    livestock.feed('duck');
    const next = new ProgressSystem({ store: new SaveStore(storage, () => 6) });
    expect(next.livestock.code).toBe(livestock.code);
    expect(next.livestock.isHungry('duck')).toBe(false);
  });
});

describe('what it brings in', () => {
  it('is worth the walk, and no more than other work', () => {
    const { livestock, keep, raise } = farmyard();
    const spent = 5 * BREEDS.chicken.price + 5 * BREEDS.duck.price + 2 * BREEDS.pig.price;
    keep('chicken', 5);
    keep('duck', 5);
    keep('pig');
    keep('pig');
    let earned = 0;
    const days = 12;
    for (let day = 0; day < days; day += 1) {
      raise(1);
      for (const id of ['chicken', 'duck'] as const) livestock.gather(id);
      earned += livestock.sell();
      for (const slot of [0, 1]) earned += livestock.givePig(slot);
    }
    // A plot of rice brings 35.000 in one go, a basket of tea 42.000: this a little less each day.
    const daily = (earned - spent) / days;
    expect(daily).toBeGreaterThan(10_000);
    expect(daily).toBeLessThan(42_000);
    for (const id of STOCK_IDS) {
      const { price, worth, grown } = BREEDS[id];
      expect((worth - price) / grown).toBeLessThan(20_000);
    }
  });
});
