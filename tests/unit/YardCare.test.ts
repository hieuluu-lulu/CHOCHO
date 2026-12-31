import { describe, expect, it } from 'vitest';
import { SOAK } from '../../src/data/ditch';
import { STOCK_CONFIG, yardFrom, type CareDeed, type YardLook } from '../../src/data/livestock';
import type { PastimeAction } from '../../src/data/pastimes';
import type { Word } from '../../src/data/words';
import type { Spot } from '../../src/game/navigation/Spot';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { StockShop } from '../../src/game/pastimes/stock/StockShop';
import { YardCare } from '../../src/game/pastimes/stock/YardCare';
import { lies, type Yard } from '../../src/game/pastimes/stock/yardDeeds';
import { Purse } from '../../src/game/systems/Purse';
import { Child, DT, finish, STILL, trading } from './trading';
import { BACKYARD, DAYTIME, farmyard, TestBarn } from './stockYard';

/** The market is far down the road, straight out of the gate. */
const STALL = { x: 0, z: -40 };
const { bran, coop, hut, pan, pond, strew, sty } = BACKYARD;

function household({ friends = null as YardLook | null } = {}) {
  const yard = farmyard();
  const { livestock, barn, own } = yard;
  const events: PastimeEvent[] = [];
  const told: [number, CareDeed][] = [];
  const said: Word[] = [];
  const soaked: number[] = [];
  const world = { hour: DAYTIME, out: false, sees: true, lured: false, wrestles: false };
  const trade = trading({ isOut: () => world.out });
  const purse = new Purse();
  const sees = (): boolean => world.sees;
  const emit = (event: PastimeEvent): void => void events.push(event);
  const shop = new StockShop({
    ...{ place: { stall: STALL }, livestock, purse, exchange: trade.exchange },
    ...{ pig: () => barn.pig, sees, emit },
  });
  const theirs = new TestBarn();
  if (friends) theirs.show(friends);
  const host: Yard = { barn: theirs, host: { seat: 3, name: 'Na' } };
  const care = new YardCare({
    ...{ livestock, shop, sees, emit },
    yardAt: (at) => (lies(at, BACKYARD.bounds) ? (friends ? host : own) : null),
    hour: () => world.hour,
    soil: (level) => void soaked.push(level),
    tell: (seat, deed) => void told.push([seat, deed]),
    say: (word) => void said.push(word),
    lures: () => world.lured,
    wrestles: () => world.wrestles,
  });
  const me = new Child();
  const stand = (at: Spot): PastimeAction | null => {
    me.goTo(at);
    care.update(DT, me, STILL);
    return care.action;
  };
  /** Does what there is to do there, and waits until it is done. */
  const act = (at: Spot, what?: PastimeAction): string[] => {
    const offered = stand(at);
    if (what) expect(offered).toBe(what);
    care.interact(me);
    const deeds: string[] = [];
    for (let step = 0; step < 6 / DT && care.moment; step += 1) {
      const { deed } = care.moment;
      if (deeds.at(-1) !== deed) deeds.push(deed);
      care.update(DT, me, STILL);
    }
    return deeds;
  };
  /** Goes there at a walk; the pig comes along if it is on the rope. */
  const walk = (to: Spot, seconds: number): void => {
    const { x, z } = me.position;
    const steps = Math.round(seconds / DT);
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps;
      me.goTo({ x: x + (to.x - x) * share, z: z + (to.z - z) * share });
      shop.update(DT, me, STILL);
      care.update(DT, me, STILL);
      barn.pig.step(DT);
    }
  };
  return {
    ...{ ...yard, care, shop, purse, me, world, events, told, said, soaked, theirs },
    ...{ stand, act, walk },
  };
}

describe('in the yard behind one’s own house', () => {
  it('lets out whoever has been carried home, before one’s feet', () => {
    const { livestock, care, me, act, barn, events } = household();
    livestock.buy('chicken');
    livestock.buy('chicken');
    expect(act({ x: 0, z: 3 }, 'openCage')).toEqual(['uncage']);
    expect(livestock.cage).toBeNull();
    expect(livestock.count('chicken')).toBe(2);
    expect(barn.done).toEqual(['show']);
    expect(events).toEqual(['uncage']);
    expect(care.line).toBe('uncage');
    expect(me.position.z).toBeCloseTo(3);
  });

  it('feeds hens and ducks from where one strews for them, once a day', () => {
    const { livestock, care, me, keep, act, stand, barn, events, calendar } = household();
    keep('chicken');
    keep('duck');
    expect(act(strew, 'strewHens')).toEqual(['strew']);
    expect([me.position.x, me.position.z]).toEqual([strew.x, strew.z]);
    expect(barn.done).toEqual(['strew:chicken']);
    expect(events).toEqual(['strew', 'done']);
    expect(care.line).toBe('fed');
    expect(livestock.isHungry('chicken')).toBe(false);
    expect(stand(strew)).toBeNull();
    act(pond.stand, 'strewDucks');
    expect(barn.done).toEqual(['strew:chicken', 'strew:duck']);
    expect(stand(pond.stand)).toBeNull();
    calendar.day += 1;
    expect(stand(strew)).toBe('strewHens');
  });

  it('does nothing that has not been seen to happen, for whoever walks off', () => {
    const { livestock, care, me, keep, stand } = household();
    keep('chicken');
    stand(strew);
    care.interact(me);
    for (let step = 0; step < 6; step += 1) care.update(DT, me, STILL);
    expect(care.moment?.deed).toBe('strew');
    care.leave();
    expect(care.active).toBe(false);
    expect(livestock.isHungry('chicken')).toBe(true);
  });

  it('holds nobody for long: pushing off breaks off what is not done yet', () => {
    const { livestock, care, me, keep, stand, barn } = household();
    keep('pig');
    stand(sty.stand);
    care.interact(me);
    for (let step = 0; step < 1 / DT; step += 1) care.update(DT, me, STILL);
    expect(care.moment?.deed).toBe('wash');
    let steps = 0;
    for (; care.moment && steps < 60; steps += 1) care.update(DT, me, { ...STILL, moveY: 1 });
    expect(steps * DT).toBeLessThan(0.3);
    expect(livestock.look.clean).toBe(false);
    expect(barn.done).toEqual(['wash:0']);
  });

  it('is seen to take its time, up to a wash of nearly four seconds', () => {
    const {
      uncage,
      strew: strews,
      ladle,
      pour,
      gather,
      brood,
      wash,
      cage,
      tie,
      push,
    } = STOCK_CONFIG;
    for (const seconds of [uncage, strews, ladle, pour, gather, brood, wash, cage, tie, push]) {
      expect(seconds).toBeGreaterThanOrEqual(1.5);
      expect(seconds).toBeLessThan(4);
    }
  });

  it('misses a hen that has run off by the time that the hands close', () => {
    const { livestock, care, me, keep, raise, stand, barn } = household();
    keep('duck');
    raise(3);
    livestock.feed('duck');
    barn.show(livestock.look);
    barn.put('duck', 0, { x: 0, z: 0 });
    expect(stand({ x: 0.5, z: 0 })).toBe('cageFowl');
    care.interact(me);
    care.update(DT, me, STILL);
    barn.put('duck', 0, { x: -2, z: 0 });
    finish(care, me);
    expect([livestock.cage, care.line]).toEqual([null, 'fled']);
  });

  it('carries bran from the jar to the trough, slowly, and the bucket back', () => {
    const { livestock, care, keep, act, stand, barn, events } = household();
    keep('pig');
    expect(act(bran, 'takeBran')).toEqual(['ladle']);
    expect([care.load, care.full, care.line]).toEqual(['bucket', true, 'bucket']);
    expect(care.pace).toEqual(STOCK_CONFIG.pace.bucket);
    // With a bucket in hand nobody strews rice, or gathers eggs.
    expect(stand(coop.stand)).toBeNull();
    expect(act(sty.stand, 'pourBran')).toEqual(['pour']);
    expect(barn.done).toEqual(['fill']);
    expect(livestock.isHungry('pig')).toBe(false);
    expect([care.load, care.full]).toEqual(['bucket', false]);
    expect(events).toEqual(['ladle', 'ladle', 'bran', 'done']);
    expect(stand(bran)).toBe('putBran');
    act(bran, 'putBran');
    expect([care.active, care.load]).toEqual([false, null]);
    expect(stand(bran)).toBeNull();
  });

  it('leaves the bucket in the yard when it is over, or a dog comes', () => {
    const { care, keep, act, stand } = household();
    keep('pig');
    act(bran, 'takeBran');
    stand({ x: 0, z: -6 });
    expect(care.load).toBe('bucket');
    stand({ x: 0, z: -7 });
    expect([care.load, care.line, care.attended]).toEqual([null, 'left', true]);
    act(bran, 'takeBran');
    care.leave();
    expect(care.active).toBe(false);
  });

  it('keeps nobody from a pig that is out with a bucket of no use, and loses it in the mud', () => {
    const { world, care, keep, act, stand, barn } = household();
    keep('pig');
    act(bran, 'takeBran');
    barn.pig.breakOut(0, 'half');
    stand(strew);
    // This one has bran in it, which the pig would come for.
    expect([care.active, care.load]).toEqual([true, 'bucket']);
    act(sty.stand, 'pourBran');
    stand(strew);
    expect([care.active, care.load]).toEqual([false, 'bucket']);
    world.wrestles = true;
    stand(strew);
    expect(care.load).toBeNull();
  });

  it('gathers eggs, or leaves them for a hen to sit on', () => {
    const { livestock, care, me, keep, raise, act, stand, events } = household();
    keep('chicken', 2);
    raise(4);
    expect(livestock.look.pens.chicken.eggs).toBe(2);
    expect(stand(coop.stand)).toBe('gatherEggs');
    expect([care.offers, care.line, care.attended]).toEqual(['leaveEggs', 'nest', true]);
    care.interactOther(me);
    finish(care, me);
    expect(livestock.look.brood).toBe(2);
    expect(care.line).toBe('brood');
    raise(1);
    // The other one still lays.
    act(coop.stand, 'gatherEggs');
    expect(livestock.produce).toBe(1);
    expect(events.filter((event) => event === 'egg')).toHaveLength(2);
    expect(stand(hut.stand)).toBeNull();
  });

  it('washes a pig once a day, gets wet, and scratches it as often as one likes', () => {
    const { livestock, care, me, keep, act, stand, barn, events, soaked } = household();
    keep('pig');
    livestock.feed('pig');
    expect(stand(sty.stand)).toBe('washPig');
    expect(care.offers).toBe('scratchPig');
    act(sty.stand);
    expect(barn.done).toEqual(['wash:0']);
    expect(events).toEqual(['scrub', 'scrub', 'scrub', 'shakeOff']);
    expect(soaked).toEqual([SOAK.wet]);
    expect(livestock.look.clean).toBe(true);
    for (let time = 0; time < 2; time += 1) {
      expect(act(sty.stand, 'scratchPig')).toEqual(['scratch']);
      expect(me.facing).toBe(sty.stand.yaw);
    }
    expect(barn.done).toEqual(['wash:0', 'scratch:0', 'scratch:0']);
  });

  it('catches a grown fowl for the market, but never the hen that sits', () => {
    const { livestock, care, keep, raise, act, stand, barn, world } = household();
    keep('chicken', 2);
    raise(4);
    livestock.brood();
    livestock.feed('chicken');
    barn.show(livestock.look);
    barn.put('chicken', 0, { x: 0, z: 0 });
    barn.put('chicken', 1, { x: 3, z: -1 });
    expect(stand({ x: 0.3, z: 0 })).toBeNull();
    world.out = true;
    expect(stand({ x: 2.7, z: -1 })).toBeNull();
    world.out = false;
    expect(act({ x: 2.7, z: -1 }, 'cageFowl')).toEqual(['cage']);
    expect(livestock.cage).toEqual({ id: 'chicken', grown: true, count: 1 });
    // Whoever thinks better of it lets her out again.
    stand({ x: 0, z: 0 });
    expect([care.action, care.offers, care.line]).toEqual([null, 'openCage', 'caged']);
  });

  it('leaves everybody in peace who is in for the night', () => {
    const { care, keep, raise, stand, world } = household();
    keep('chicken');
    keep('pig');
    raise(5);
    world.hour = { home: true, asleep: false };
    expect(stand(strew)).toBeNull();
    expect([care.line, care.attended]).toEqual(['abed', true]);
    expect(stand(sty.stand)).toBeNull();
    // A pig that lies in its straw still gets up for bran.
    expect(stand(bran)).toBe('takeBran');
    world.hour = { home: true, asleep: true };
    expect(stand(bran)).toBeNull();
    // And eggs do not mind the hour.
    expect(stand(coop.stand)).toBe('gatherEggs');
  });
});

describe('a grown pig on a rope', () => {
  function led() {
    const house = household();
    const { keep, raise, act, livestock } = house;
    keep('pig');
    raise(5);
    livestock.feed('pig');
    expect(act(sty.gap, 'leadPig')).toEqual(['tie']);
    return house;
  }

  it('comes along behind, and holds back whoever is too fast for it', () => {
    const { care, barn, stand, walk } = led();
    expect([care.load, care.line, barn.pig.doing]).toEqual(['rope', 'led', 'led']);
    expect(care.pace).toEqual(STOCK_CONFIG.pace.rope);
    stand({ x: 0, z: -4 });
    expect(care.pace?.walk).toBe(STOCK_CONFIG.rope.tight);
    walk({ x: 0, z: -5 }, 3);
    expect(care.pace).toEqual(STOCK_CONFIG.pace.rope);
    expect([care.action, care.other]).toEqual([null, 'dropRope']);
  });

  it('goes all the way to o Lành, who pays for it', () => {
    const { care, shop, me, purse, livestock, walk } = led();
    walk({ x: 0, z: -39 }, 24);
    expect([care.action, care.amount]).toEqual(['givePig', 130_000]);
    care.interact(me);
    expect([care.active, shop.active]).toEqual([false, true]);
    finish(shop, me);
    expect(purse.money).toBe(130_000);
    expect(livestock.count('pig')).toBe(0);
  });

  it('is led home again if she has left, and let in', () => {
    const { care, barn, livestock, walk, act, world } = led();
    walk({ x: 0, z: -39 }, 24);
    world.out = true;
    walk({ x: 0, z: -39 }, 0.1);
    expect([care.action, care.line]).toEqual([null, 'late']);
    walk({ x: 0, z: 0 }, 24);
    walk(sty.gap, 2);
    expect(act(sty.gap, 'letIn')).toEqual(['tie']);
    expect([care.active, barn.pig.slot, livestock.count('pig')]).toEqual([false, null, 1]);
  });

  it('walks home by itself once the rope is let go of, and can be caught up with', () => {
    const { care, me, barn, walk, stand } = led();
    walk({ x: 0, z: -20 }, 16);
    care.interactOther(me);
    expect([care.active, care.line, care.attended]).toEqual([false, 'strayed', true]);
    expect(barn.pig.slot).toBe(0);
    expect(stand(barn.pig.body)).toBe('leadPig');
    care.interact(me);
    expect(care.load).toBe('rope');
    care.interactOther(me);
    // Not before anybody's eyes: it takes the way by the gate.
    walk({ x: 1, z: -20 }, 4);
    expect(barn.pig.slot).toBe(0);
    walk({ x: 1, z: -20 }, 12);
    expect(barn.pig.slot).toBeNull();
  });

  it('is home at once if nobody sees it go', () => {
    const { care, me, barn, walk, world } = led();
    walk({ x: 0, z: -20 }, 16);
    world.sees = false;
    care.leave();
    care.update(DT, me, STILL);
    expect(barn.pig.slot).toBeNull();
  });
});

describe('in the yard of a friend', () => {
  function visiting() {
    const { livestock, keep, raise } = farmyard();
    keep('chicken', 2);
    keep('duck');
    keep('pig');
    raise(5);
    const hungry = livestock.look;
    for (const id of ['chicken', 'duck', 'pig'] as const) livestock.feed(id);
    livestock.wash();
    return { hungry, cared: livestock.look };
  }

  it('one feeds and washes for them, and they are told', () => {
    const { hungry, cared } = visiting();
    const house = household({ friends: hungry });
    const { care, me, theirs, told, said, act, stand, livestock, events } = house;
    act(strew, 'strewHens');
    expect([care.line, care.subject]).toEqual(['helped', 'Na']);
    // Their window does not say so yet, but nobody does it twice.
    expect(stand(strew)).toBeNull();
    expect(care.hasHelped(3, 'feed-chicken')).toBe(true);
    act(pond.stand, 'strewDucks');
    act(bran, 'takeBran');
    act(sty.stand, 'pourBran');
    act(bran, 'putBran');
    act(sty.stand, 'washPig');
    expect(told).toEqual([
      [3, 'feed-chicken'],
      [3, 'feed-duck'],
      [3, 'feed-pig'],
      [3, 'wash-pig'],
    ]);
    expect(theirs.done).toEqual(['strew:chicken', 'strew:duck', 'fill', 'wash:0']);
    expect(stand(sty.stand)).toBe('scratchPig');
    // None of it is the player's own, nor teaches them anything.
    expect(events).not.toContain('done');
    expect(livestock.isEmpty).toBe(true);
    expect(said).toEqual([]);
    theirs.show(cared);
    care.update(DT, me, STILL);
    expect(said.every((word) => word.line === 'stock-thanks' && word.child === 'Na')).toBe(true);
    expect(said.length).toBeGreaterThan(0);
    expect(care.hasHelped(3, 'wash-pig')).toBe(false);
  });

  it('one can try again if they have never heard of it', () => {
    const { hungry } = visiting();
    const { care, me, act, stand } = household({ friends: hungry });
    act(strew, 'strewHens');
    for (let step = 0; step < 9 / DT; step += 1) care.update(DT, me, STILL);
    expect(stand(strew)).toBe('strewHens');
  });

  it('nothing of theirs is taken, opened, led away or sold', () => {
    const { cared } = visiting();
    const { stand, care, livestock, theirs } = household({ friends: cared });
    expect(cared.pens.chicken.eggs).toBeGreaterThan(0);
    livestock.buy('chicken');
    const spots = [coop.stand, hut.stand, strew, pond.stand, bran, sty.gap, pan, { x: 0, z: 0 }];
    for (const spot of spots) expect(stand(spot)).toBeNull();
    expect(care.offers).toBeNull();
    // A pig likes to be scratched by anybody.
    theirs.show(yardFrom(0));
    expect(stand(sty.stand)).toBeNull();
    theirs.show(cared);
    expect(stand(sty.stand)).toBe('scratchPig');
  });
});
