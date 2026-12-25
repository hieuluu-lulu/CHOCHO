import { describe, expect, it } from 'vitest';
import { GIFT_CONFIG, GIFTS, type Gift } from '../../src/data/feast';
import { CHEAPEST_GIFT, GIFT_PRICES } from '../../src/data/work';
import { GiftShop } from '../../src/game/pastimes/GiftShop';
import { PastimeSystem } from '../../src/game/systems/PastimeSystem';
import { Purse } from '../../src/game/systems/Purse';
import { Child, DT, finish, STILL, trading } from './trading';

const STALL = { x: 3, z: 1 };

function atTheStall(money = 0, given: readonly Gift[] = []) {
  const purse = new Purse();
  purse.earn('tea', money);
  const { exchange, events, emit } = trading();
  const shop = new GiftShop(
    [STALL, { x: 90, z: 0 }],
    purse,
    (gift) => given.includes(gift),
    exchange,
    emit,
  );
  const system = new PastimeSystem([shop]);
  const child = new Child();
  child.goTo({ x: STALL.x, z: STALL.z + 0.6 });
  const look = (): void => void system.look(child.position, false);
  const press = (): void => {
    system.interact(child);
    look();
  };
  const another = (): void => {
    system.interactOther(child);
    look();
  };
  const wait = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) system.update(DT, child, STILL);
    look();
  };
  look();
  return { purse, exchange, events, shop, system, child, press, another, wait };
}

describe('the cake stall', () => {
  it('shows one basket after the other, for nothing, for as long as one likes to look', () => {
    const { purse, exchange, shop, system, press, another, wait } = atTheStall(100_000);
    expect([system.action, shop.attended]).toEqual(['shop', false]);
    press();
    wait(1);
    expect([system.active, system.action, shop.other]).toEqual([true, 'gift', 'browse']);
    const seen = GIFTS.map(() => {
      const shown = shop.line;
      expect(exchange.offer).toBe(shown);
      expect([system.target, system.amount]).toEqual([shown, GIFT_PRICES[shown as Gift]]);
      another();
      wait(0.5);
      return shown;
    });
    expect([...seen].sort()).toEqual([...GIFTS].sort());
    expect(shop.line).toBe(seen[0]);
    expect([shop.count, shop.total]).toEqual([100_000, GIFT_PRICES[seen[0] as Gift]]);
    system.leave();
    expect([system.active, purse.money, purse.gift]).toEqual([false, 100_000, null]);
  });

  it('takes the money first, and hands over the basket for it', () => {
    const { purse, events, shop, system, child, press, wait } = atTheStall(50_000);
    press();
    wait(0.6);
    const wanted = shop.line as Gift;
    press();
    expect([shop.line, shop.action, shop.other, purse.money]).toEqual(['deal', null, null, 50_000]);
    // Pressing on does not make it any faster, nor buy two.
    press();
    const seconds = finish(shop, child);
    expect(seconds).toBeGreaterThan(1.5);
    expect([purse.gift, purse.money]).toEqual([wanted, 50_000 - GIFT_PRICES[wanted]]);
    expect(events).toEqual(['take', 'coins', 'take']);
    expect([shop.active, shop.line, shop.attended]).toEqual([false, 'thanks', true]);
    wait(GIFT_CONFIG.sold + 0.1);
    expect(system.active).toBe(false);
    expect(shop.attended).toBe(false);
  });

  it('takes a basket back for what it cost, whichever way the difference goes', () => {
    const { purse, shop, child, press, another, wait } = atTheStall(200_000);
    const spent = (): number => 200_000 - purse.money;
    const buy = (gift: Gift): void => {
      press();
      wait(0.6);
      for (let turn = 0; turn < GIFTS.length && shop.line !== gift; turn += 1) another();
      expect(shop.line).toBe(gift);
      press();
      finish(shop, child);
      expect([purse.gift, spent()]).toEqual([gift, GIFT_PRICES[gift]]);
    };
    buy('fruit');
    buy('flowers');
    buy('sweets');
    // The one they have along is not shown to them again.
    press();
    for (let turn = 0; turn < 5; turn += 1) {
      wait(0.3);
      expect(shop.line).not.toBe('sweets');
      expect(shop.action).toBe('swap');
      another();
    }
  });

  it('tells whoever is short of money where there is some to be earned', () => {
    const { purse, events, shop, press, wait } = atTheStall(CHEAPEST_GIFT - 1_000);
    expect([shop.wished, shop.affordable]).toEqual([false, false]);
    press();
    wait(0.6);
    expect(shop.action).toBe('ask');
    press();
    expect([shop.active, shop.line, shop.attended, shop.wished]).toEqual([
      false,
      'ask',
      true,
      true,
    ]);
    expect([shop.count, shop.total]).toEqual([CHEAPEST_GIFT - 1_000, CHEAPEST_GIFT]);
    expect([purse.gift, events]).toEqual([null, ['take', 'ask']]);
    wait(GIFT_CONFIG.advice + 0.1);
    expect([shop.attended, shop.wished]).toEqual([false, true]);
    purse.earn('tea', 1_000);
    expect(shop.affordable).toBe(true);
    wait(GIFT_CONFIG.wish);
    expect(shop.wished).toBe(false);
  });

  it('shows what is not on the altar yet before anything else', () => {
    const { shop, press, wait } = atTheStall(100_000, ['sweets', 'fruit']);
    press();
    wait(0.5);
    expect(shop.line).toBe('flowers');
  });

  it('gives the basket to whoever is chased away after having paid', () => {
    const { purse, shop, system, press, wait } = atTheStall(60_000);
    press();
    wait(0.6);
    const wanted = shop.line as Gift;
    press();
    wait(0.3);
    system.reset();
    expect([purse.gift, purse.money]).toEqual([wanted, 60_000 - GIFT_PRICES[wanted]]);
    expect(system.active).toBe(false);
  });

  it('costs nobody anything, whenever a dog comes by, or the game is saved and left', () => {
    // From the first look at a basket to well after the last thing has changed hands.
    for (let after = 0; after < 3.6; after += 0.05) {
      const { purse, system, press, wait } = atTheStall(75_000);
      const worth = (): number => {
        const { money, giftId } = purse.save();
        return money + (giftId === '' ? 0 : GIFT_PRICES[giftId as Gift]);
      };
      press();
      wait(0.6);
      press();
      wait(after);
      expect(worth()).toBe(75_000);
      system.reset();
      expect(worth()).toBe(75_000);
      expect(purse.gift).not.toBeNull();
      // Another one instead, broken off as early.
      wait(0.1);
      press();
      wait(0.6);
      const [held, action] = [purse.gift, system.action];
      expect(action).toBe('swap');
      press();
      wait(after);
      expect(worth()).toBe(75_000);
      system.reset();
      expect(worth()).toBe(75_000);
      expect(purse.gift).not.toBe(held);
    }
  });
});
