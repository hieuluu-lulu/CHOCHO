import { describe, expect, it } from 'vitest';
import { BREEDS, cageCode } from '../../src/data/livestock';
import type { Passing } from '../../src/game/pastimes/Exchange';
import { StockShop } from '../../src/game/pastimes/stock/StockShop';
import { Purse } from '../../src/game/systems/Purse';
import { Child, DT, finish, STILL, trading } from './trading';
import { farmyard } from './stockYard';

const STALL = { x: 0, z: 0 };

function market({ money = 200_000, out = false } = {}) {
  const yard = farmyard();
  const { livestock, barn } = yard;
  const seller = { out };
  const eyes = { open: true };
  const trade = trading({ isOut: () => seller.out });
  const purse = new Purse();
  purse.earn('fish', money);
  const shop = new StockShop({
    ...{ place: { stall: STALL }, livestock, purse, exchange: trade.exchange },
    ...{ pig: () => barn.pig, sees: () => eyes.open, emit: trade.emit },
  });
  const me = new Child();
  /** What has gone from hand to hand, and which way. */
  const passed: string[] = [];
  const watch = (): void => {
    const { passing } = trade.exchange;
    if (!passing) return;
    const { goods, amount, from }: Readonly<Passing> = passing;
    const told = `${from} ${goods} ${String(amount)}`;
    if (passed.at(-1) !== told) passed.push(told);
  };
  const settle = (): void => {
    for (let step = 0; step < 12 / DT && (step < 2 || trade.exchange.busy); step += 1) {
      shop.update(DT, me, STILL);
      watch();
    }
  };
  return { ...yard, ...trade, purse, shop, me, seller, eyes, passed, settle };
}

describe('the young animals of o Lành', () => {
  it('are held up one kind after the other, each with its price', () => {
    const { shop, me } = market();
    expect(shop.distanceFrom(me.position)).toBe(0);
    expect(shop.action).toBe('seeStock');
    expect(shop.shown).toBeNull();
    shop.interact(me);
    const seen = [0, 1, 2, 3].map(() => {
      const kind = [shop.shown, shop.line, shop.amount];
      shop.interactOther();
      return kind;
    });
    expect(seen).toEqual([
      ['chicken', 'chicken', 10_000],
      ['duck', 'duck', 12_000],
      ['pig', 'pig', 45_000],
      ['chicken', 'chicken', 10_000],
    ]);
    expect([shop.action, shop.other]).toEqual(['buyStock', 'nextStock']);
  });

  it('are paid for and go into the cage, and on it goes until that is full', () => {
    const { shop, me, purse, livestock, passed, settle, exchange } = market();
    shop.interact(me);
    settle();
    shop.interact(me);
    expect(shop.action).toBeNull();
    settle();
    const one = cageCode({ id: 'chicken', grown: false, count: 1 });
    expect(passed).toEqual(['player notes 10000', `dealer cage ${String(one)}`]);
    expect(livestock.cage).toEqual({ id: 'chicken', grown: false, count: 1 });
    expect(purse.money).toBe(190_000);
    // She holds up another one right away.
    expect(shop.active).toBe(true);
    expect(exchange.offer).toBe('cage');
    passed.length = 0;
    shop.interact(me);
    settle();
    // This time the cage goes over first.
    expect(passed[0]).toBe(`player cage ${String(one)}`);
    for (let more = 0; more < 2; more += 1) {
      shop.interact(me);
      settle();
    }
    shop.interact(me);
    finish(shop, me);
    expect(livestock.cage?.count).toBe(5);
    expect(shop.attended).toBe(true);
    expect(shop.line).toBe('bought');
  });

  it('are not sold to whoever has no room for them, in the cage or at home', () => {
    const { shop, me, livestock, keep, settle } = market();
    livestock.buy('duck');
    shop.interact(me);
    expect(shop.shown).toBe('duck');
    shop.interactOther();
    expect([shop.shown, shop.line, shop.action]).toEqual(['pig', 'apart', null]);
    shop.interact(me);
    settle();
    expect(livestock.cage).toEqual({ id: 'duck', grown: false, count: 1 });
    shop.leave();
    keep('duck', 4);
    livestock.buy('pig');
    shop.interact(me);
    expect([shop.shown, shop.line]).toEqual(['pig', 'packed']);
    shop.leave();
    livestock.open();
    shop.interact(me);
    for (let next = 0; next < 3 && shop.shown !== 'duck'; next += 1) shop.interactOther();
    expect([shop.line, shop.action, shop.amount]).toEqual(['full', null, null]);
  });

  it('are too dear for whoever has no money: they are told to go and earn some', () => {
    const { shop, me, purse, livestock, events } = market({ money: 9_000 });
    shop.interact(me);
    expect([shop.action, shop.count, shop.total]).toEqual(['ask', 9_000, 10_000]);
    shop.interact(me);
    expect(shop.active).toBe(false);
    expect([shop.attended, shop.line, shop.total]).toEqual([true, 'poor', 10_000]);
    expect(shop.wished).toBe(true);
    expect(events).toContain('ask');
    expect([purse.money, livestock.cage]).toEqual([9_000, null]);
    purse.earn('fish', 5_000);
    expect(shop.wished).toBe(false);
  });

  it('are paid for once and handed over, also to somebody who walks off in the middle of it', () => {
    const { shop, me, purse, livestock } = market();
    shop.interact(me);
    shop.update(DT, me, STILL);
    shop.interact(me);
    shop.update(DT, me, STILL);
    shop.leave();
    expect(livestock.cage?.count).toBe(1);
    expect(purse.money).toBe(190_000);
  });

  it('are only sold while she is there', () => {
    const { shop, me, seller } = market({ out: true });
    expect([shop.open, shop.distanceFrom(me.position)]).toEqual([false, Infinity]);
    seller.out = false;
    expect(shop.distanceFrom(me.position)).toBe(0);
    me.goTo({ x: 2, z: 0 });
    expect(shop.distanceFrom(me.position)).toBe(Infinity);
  });
});

describe('whoever has grown up', () => {
  it('is handed over in the cage, for what it is worth', () => {
    const { shop, me, purse, livestock, keep, raise, passed, settle } = market({ money: 60_000 });
    keep('duck', 2);
    raise(BREEDS.duck.grown);
    expect(livestock.catch('duck', 0) && livestock.catch('duck', 1)).toBe(true);
    expect([shop.action, shop.amount]).toEqual(['giveStock', 72_000]);
    shop.interact(me);
    settle();
    const two = cageCode({ id: 'duck', grown: true, count: 2 });
    expect(passed).toEqual([`player cage ${String(two)}`, 'dealer notes 72000']);
    finish(shop, me);
    expect([livestock.cage, purse.money, shop.line]).toEqual([null, 132_000, 'given']);
    // Nothing is left to be paid for again.
    expect(shop.action).toBe('seeStock');
  });

  it('is a pig on a rope: it stays there until nobody looks', () => {
    const { shop, me, purse, livestock, barn, keep, raise, eyes, passed } = market({ money: 0 });
    keep('pig');
    raise(BREEDS.pig.grown);
    barn.pig.takeOut(0, 'grown');
    [barn.pig.body.x, barn.pig.body.z] = [1, 1];
    expect(shop.takePig(me)).toBe(true);
    finish(shop, me);
    expect(purse.money).toBe(BREEDS.pig.worth);
    expect(livestock.count('pig')).toBe(0);
    expect(passed).toEqual([]);
    shop.update(DT, me, STILL);
    expect(barn.pig.slot).toBe(0);
    eyes.open = false;
    shop.update(DT, me, STILL);
    expect(barn.pig.slot).toBeNull();
    expect(shop.takePig(me)).toBe(false);
  });

  it('is not a pig that has still to grow', () => {
    const { shop, me, purse, barn, keep, raise } = market({ money: 0 });
    keep('pig');
    raise(3);
    barn.pig.takeOut(0, 'half');
    expect(shop.takePig(me)).toBe(false);
    expect([shop.active, purse.money]).toEqual([false, 0]);
  });
});
