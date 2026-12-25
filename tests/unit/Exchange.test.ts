import { describe, expect, it } from 'vitest';
import { EXCHANGE_CONFIG as CONFIG } from '../../src/data/work';
import { holdOut, restingArms } from '../../src/game/entities/Figure/dealPoses';
import { notesFor, HANDFUL } from '../../src/game/entities/Pastimes/tradeGoods';
import { createPose } from '../../src/game/entities/Player/PlayerAnimator';
import type { Handing, Saddle } from '../../src/game/pastimes/Exchange';
import { Child, DT, STILL, trading, type TradingOptions } from './trading';

const SPOT = { x: 4, z: 2 };

/** A deal in which money goes one way and a basket the other. */
function dealing(options: TradingOptions = {}) {
  const { exchange, theirs } = trading(options);
  const child = new Child();
  child.goTo({ x: SPOT.x + 0.5, z: SPOT.z + 0.8 });
  const owner = {};
  const taken: string[] = [];
  const handings: Handing[] = [
    {
      goods: 'notes',
      amount: 45_000,
      from: 'player',
      pause: CONFIG.count,
      taken: () => taken.push('notes'),
    },
    { goods: 'fruit', from: 'dealer', taken: () => taken.push('fruit') },
  ];
  const step = (steering = STILL): void => {
    exchange.step(DT, child, steering);
  };
  const begin = (): void => {
    exchange.begin(owner, child, SPOT, handings);
  };
  return { exchange, theirs, child, owner, taken, handings, step, begin };
}

describe('handing something over', () => {
  it('goes one thing after the other, held out by one and taken by the other', () => {
    const { exchange, theirs, child, taken, step, begin } = dealing();
    begin();
    // They step up to the table first.
    expect([exchange.busy, exchange.passing]).toEqual([true, null]);
    const seen = new Map<string, { given: number; mine: number; theirs: number; stow: number }>();
    let seconds = 0;
    while (exchange.open && seconds < 10) {
      step();
      seconds += DT;
      const { passing } = exchange;
      if (!passing) continue;
      const before = seen.get(passing.goods) ?? { given: 0, mine: 0, theirs: 0, stow: 0 };
      // It only ever goes on: nothing flies back.
      expect(passing.given).toBeGreaterThanOrEqual(before.given);
      // Nobody lets go of it before the other one has a hand on it.
      if (passing.given > 0 && passing.given < 1)
        expect(Math.min(exchange.mine.reach, theirs.reach)).toBeGreaterThan(0.95);
      seen.set(passing.goods, {
        given: passing.given,
        stow: Math.max(before.stow, passing.stow),
        mine: Math.max(before.mine, exchange.mine.reach),
        theirs: Math.max(before.theirs, theirs.reach),
      });
    }
    expect([...seen.keys()]).toEqual(['notes', 'fruit']);
    for (const [goods, most] of seen) {
      for (const share of Object.values(most)) expect(share, goods).toBeGreaterThan(0.9);
    }
    expect(taken).toEqual(['notes', 'fruit']);
    // Long enough to be seen, and not so long that anybody gets impatient.
    expect(seconds).toBeGreaterThan(2);
    expect(seconds).toBeLessThan(4);
    // They stand where one stands to trade, and look at whoever it was.
    expect(child.position.x).toBeCloseTo(SPOT.x);
    expect(child.position.z).toBeCloseTo(SPOT.z);
    expect(child.facing).toBeCloseTo(0);
    expect(exchange.mine).toEqual(restingArms());
  });

  it('is settled at once for whoever walks off, or is put elsewhere, and only once', () => {
    for (const wait of [0, 0.6, 1.5, 2.4]) {
      const { exchange, child, taken, step, begin } = dealing();
      begin();
      for (let time = 0; time < wait; time += DT) step();
      // The keys that brought them there are let go of before they count.
      for (let time = 0; time < 0.5 && exchange.open; time += DT) {
        step();
        step({ ...STILL, moveY: 1 });
      }
      exchange.leave();
      expect(taken, `after ${String(wait)} s`).toEqual(['notes', 'fruit']);
      expect([exchange.open, exchange.busy, exchange.passing]).toEqual([false, false, null]);
      expect(child.position.y).toBe(0);
    }
  });

  it('is one deal at a time', () => {
    const { exchange, owner, child, handings, begin } = dealing();
    begin();
    const other = {};
    exchange.begin(other, child, { x: 0, z: 0 }, handings);
    expect([exchange.isFor(owner), exchange.isFor(other)]).toEqual([true, false]);
    expect([exchange.involves('notes'), exchange.involves('creel', 'fruit')]).toEqual([true, true]);
    expect(exchange.involves('creel')).toBe(false);
  });

  it('gets them off the bicycle, clear of it, and on again when it is done', () => {
    const bicycle = { position: { ...SPOT } };
    const heard: string[] = [];
    let riding = true;
    const saddle: Saddle = {
      get riding() {
        return riding;
      },
      bicycle,
      dismount: () => {
        riding = false;
        heard.push('off');
      },
      mount: () => {
        riding = true;
        heard.push('on');
        return true;
      },
    };
    const { exchange, child, step, begin } = dealing({ saddle });
    begin();
    const { place } = exchange;
    if (!place) throw new Error('Nowhere to stand');
    expect(Math.hypot(place.x - SPOT.x, place.z - SPOT.z)).toBeGreaterThanOrEqual(CONFIG.clear);
    expect(heard).toEqual(['off']);
    // Meanwhile somebody has put it out of the way: they walk over to it.
    bicycle.position = { x: SPOT.x + 3, z: SPOT.z + 1 };
    for (let time = 0; time < 8 && exchange.open; time += DT) step();
    expect(heard).toEqual(['off', 'on']);
    const { x, z } = bicycle.position;
    expect(Math.hypot(child.position.x - x, child.position.z - z)).toBeCloseTo(CONFIG.clear);
    // Whoever breaks it off wants to go somewhere on foot.
    begin();
    exchange.leave();
    expect(heard).toEqual(['off', 'on', 'off']);
    expect(child.position.y).toBe(0);
  });

  it('is done at arm’s length with somebody in the open, from whichever side one comes', () => {
    for (const [dx, dz] of [
      [1.5, 0],
      [-1, 1],
      [0, -1.8],
    ] as const) {
      const { exchange, child, handings } = dealing({ sells: false });
      const post = { x: SPOT.x, z: SPOT.z - 1.6 };
      child.goTo({ x: post.x + dx, z: post.z + dz });
      exchange.begin({}, child, SPOT, handings);
      const { place } = exchange;
      if (!place) throw new Error('Nowhere to stand');
      expect(Math.hypot(place.x - post.x, place.z - post.z)).toBeCloseTo(CONFIG.apart);
      expect(Math.sign(place.x - post.x) * Math.sign(dx)).toBeGreaterThanOrEqual(0);
      // Face to face.
      const [ahead, across] = [-Math.sin(place.yaw), -Math.cos(place.yaw)];
      expect(ahead * (post.x - place.x) + across * (post.z - place.z)).toBeCloseTo(CONFIG.apart);
    }
  });

  it('works out even if nobody is to be seen there', () => {
    const { exchange, taken, step, begin } = dealing({ deserted: true });
    begin();
    for (let time = 0; time < 6 && exchange.open; time += DT) step();
    expect([exchange.open, taken]).toEqual([false, ['notes', 'fruit']]);
  });
});

describe('the hands', () => {
  it('leave a pose alone while they rest, and take both arms or only the left one', () => {
    const pose = createPose();
    const before = { ...pose };
    holdOut(pose, restingArms());
    expect(pose).toEqual(before);
    holdOut(pose, { ...restingArms(), hold: 1, reach: 1 }, 'left');
    expect(pose.leftArm).toBeGreaterThan(1.5);
    expect(pose.rightArm).toBe(before.rightArm);
    holdOut(pose, { ...restingArms(), hold: 1, reach: 1 });
    expect(pose.rightArm).toBeCloseTo(pose.leftArm);
    expect(pose.rightArmSpread).toBeCloseTo(pose.leftArmSpread);
  });

  it('hold as few notes as it takes, and never more than fit into them', () => {
    const values = (amount: number): number[] => notesFor(amount).map(({ value }) => value);
    expect(values(45_000)).toEqual([20_000, 20_000, 5_000]);
    expect(values(60_000)).toEqual([50_000, 10_000]);
    for (let amount = 1_000; amount <= 200_000; amount += 1_000) {
      const notes = values(amount);
      expect(notes.length).toBeGreaterThan(0);
      expect(notes.length).toBeLessThanOrEqual(HANDFUL);
    }
  });
});
