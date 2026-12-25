import { describe, expect, it } from 'vitest';
import { LESSON_IDS } from '../../src/data/missions';
import { FISH_PRICES, GIFT_PRICES } from '../../src/data/work';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { DELIVERY_PLACES, LANDING_FISH } from '../../src/game/world/neighborhood/workPlaces';
import { GIFT_SPOTS } from '../../src/game/world/neighborhood/giftStalls';
import { playHamlet } from './hamletPlay';
import { createNeighborhoodNav } from './neighborhoodMap';

const { nav } = createNeighborhoodNav();

function visit() {
  const progress = new ProgressSystem();
  for (const lesson of LESSON_IDS.slice(0, 5)) progress.learn(lesson);
  const heard: string[] = [];
  const game = playHamlet(nav, progress, { onSound: ({ cue }) => heard.push(cue) });
  const { hud, step, until, scene } = game;
  const press = (what: string, action: string): void => {
    until(what, () => hud().prompt?.action === action, 4);
    step({ interactPressed: true });
  };
  /** What is drawn of whatever goes from hand to hand. */
  const inHand = (name: string): boolean => {
    scene.interpolate(1);
    return scene.scene.getObjectByName(`trade-${name}`)?.visible === true;
  };
  /** Whether the creel is seen on the hip. */
  const onHip = (): boolean => {
    scene.interpolate(1);
    return scene.scene.getObjectByName('hip-creel')?.visible === true;
  };
  return { ...game, progress, heard, press, inHand, onHip };
}

describe('earning and spending', () => {
  it('takes a parcel to somebody in the village, who pays for it by hand', () => {
    const { progress, heard, hud, until, goTo, press, run, info } = visit();
    const { depot, customers } = DELIVERY_PLACES;
    expect(hud().money).toBe(0);
    goTo(depot.x, depot.z + 1);
    // Whoever it goes to is a matter of luck; one that is near by will do.
    const wanted = ['hall', 'landing', 'chu-bay', 'co-hanh'];
    for (let turn = 0; turn < 20 && !wanted.includes(hud().pastime?.line ?? ''); turn += 1) {
      if (hud().pastime?.id === 'delivery') {
        goTo(depot.x - 6, depot.z + 3);
        goTo(depot.x, depot.z + 1);
        press('it is taken back', 'giveBack');
        until('it is off their back', () => hud().prompt?.action === 'collect', 5);
      }
      press('there are parcels', 'collect');
      until('it is on their back', () => hud().pastime?.count !== null, 5);
      run(0.1);
    }
    const customer = customers.find(({ id }) => id === hud().pastime?.line);
    if (!customer) throw new Error('Nobody waits for it');
    expect(wanted).toContain(customer.id);
    goTo(customer.x, customer.z, true, 1.4, 60);
    until('it can be handed over', () => hud().prompt?.action === 'deliver', 2);
    const amount = hud().prompt?.amount ?? 0;
    expect(amount).toBeGreaterThan(10_000);
    press('they take it', 'deliver');
    until('they pay', () => progress.purse.money > 0, 6);
    expect(progress.purse.money).toBe(amount);
    run(0.2);
    expect(hud().money).toBe(amount);
    expect(heard).toContain('coins');
    expect(progress.hasLesson('deliver-parcel')).toBe(true);
    expect(info()['purse.money']).toBe(amount);
  }, 40000);

  it('leaves nothing on their back, and pays for nothing, once progress is erased', () => {
    const { progress, scene, press, run, goTo, until, info, inHand } = visit();
    const { purse } = progress;
    const { depot } = DELIVERY_PLACES;
    goTo(depot.x, depot.z + 1);
    press('there are parcels', 'collect');
    until('it is on their back', () => info()['work.load'] === 'parcel', 5);
    progress.reset();
    scene.restart();
    run(0.2);
    expect([info()['work.load'], purse.isEmpty]).toEqual(['', true]);

    // In the middle of a sale the money is not theirs yet, and never will be.
    purse.keep('loc');
    goTo(-40, 6);
    goTo(LANDING_FISH.x, LANDING_FISH.z + 2);
    press('there is a fish seller', 'sell');
    until('money changes hands', () => inHand('notes'), 6);
    progress.reset();
    scene.restart();
    run(1);
    expect([purse.isEmpty, purse.money, progress.score]).toEqual([true, 0, 0]);
  }, 40000);

  it('sells the catch at the landing, and buys a basket next door for it', () => {
    const { progress, hud, until, goTo, press, inHand, onHip, run, step } = visit();
    const { purse } = progress;
    expect(onHip()).toBe(false);
    for (const fish of ['tom', 'loc'] as const) purse.keep(fish);
    const worth = FISH_PRICES.tom + FISH_PRICES.loc;
    goTo(-40, 6);
    goTo(LANDING_FISH.x, LANDING_FISH.z + 2);
    expect(onHip()).toBe(true);
    press('there is a fish seller', 'sell');
    until('the creel changes hands', () => inHand('creel'), 3);
    expect(onHip()).toBe(false);
    expect(purse.money).toBe(0);
    until('money changes hands', () => inHand('notes'), 5);
    until('it is paid', () => purse.money === worth, 5);
    expect(progress.hasLesson('sell-fish')).toBe(true);
    run(1);
    expect([inHand('notes'), onHip()]).toEqual([false, false]);

    const [stall] = GIFT_SPOTS;
    if (!stall) throw new Error('No stall');
    goTo(stall.x + 0.4, stall.z + 0.8);
    press('there is a stall', 'shop');
    until('a basket is held up', () => hud().prompt?.action === 'gift', 4);
    until('it is to be seen', () => inHand(hud().pastime?.line ?? ''), 2);
    // F has another one shown; the cheapest is all that there is money for.
    for (let turn = 0; turn < 3 && hud().pastime?.line !== 'flowers'; turn += 1) {
      step({ throwPressed: true });
      run(0.6);
    }
    // Nobody has thrown a sandal at the stall.
    expect(hud().sandals).toBe(2);
    expect(hud().pastime?.line).toBe('flowers');
    press('it is the one', 'gift');
    until('it is theirs', () => purse.gift === 'flowers', 6);
    expect(purse.money).toBe(worth - GIFT_PRICES.flowers);
  }, 40000);
});
