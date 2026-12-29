import { describe, expect, it } from 'vitest';
import {
  CHANCE_CONFIG,
  FAVOUR_CONFIG,
  HAT_CONFIG,
  ORANGE_CONFIG,
  TOFU_CONFIG,
  type ChanceId,
} from '../../src/data/chances';
import { Favour, type FavourKind, type Loser } from '../../src/game/pastimes/chances/Favour';
import type { Lie, Loose } from '../../src/game/pastimes/chances/Loose';
import { LooseHat } from '../../src/game/pastimes/chances/LooseHat';
import { LooseOrange } from '../../src/game/pastimes/chances/LooseOrange';
import { TofuBuying, type TofuStall } from '../../src/game/pastimes/chances/TofuBuying';
import { Chances, type Chance } from '../../src/game/systems/Chances';
import { Purse } from '../../src/game/systems/Purse';
import { createRandom } from '../../src/utils/createRandom';
import { Child, DT, STILL, trading } from './trading';

/** A street that is 6 meters wide, along x. */
const LANE: Lie = { floorAt: () => 0, isFree: (_, z) => Math.abs(z) < 3 };

/** Something that begins when it is told to, and is over when it is told to be. */
class Event implements Chance {
  readonly id: ChanceId;
  on = false;
  room = true;
  begun = 0;

  constructor(id: ChanceId) {
    this.id = id;
  }
  begin(): boolean {
    this.on = this.room;
    if (this.on) this.begun += 1;
    return this.on;
  }
}

function street(seed: number) {
  const events = (['hat', 'oranges', 'tofu', 'shower'] as const).map((id) => new Event(id));
  const chances = new Chances(events, createRandom(seed));
  /** Plays on; whatever begins is over after 10 seconds. Returns when what began. */
  const live = (seconds: number, free = true): [number, ChanceId][] => {
    const log: [number, ChanceId][] = [];
    let since = 0;
    for (let time = 0; time < seconds; time += 0.25) {
      const before = chances.current;
      chances.update(0.25, free);
      const now = chances.current;
      since = now === before ? since + 0.25 : 0;
      if (now && now !== before) log.push([time, now]);
      if (now && since > 10) for (const event of events) event.on = false;
    }
    return log;
  };
  return { events, chances, live };
}

describe('what happens by chance', () => {
  it('comes first and soon if somebody asks for it, as soon as there is a place, and only once', () => {
    const { events, chances, live } = street(5);
    const shower = events.find(({ id }) => id === 'shower');
    if (!shower) throw new Error('No storm');
    chances.want('shower');
    shower.room = false;
    expect(live(60)).toEqual([]);
    shower.room = true;
    const log = live(400);
    expect(log[0]?.[1]).toBe('shower');
    expect(log[0]?.[0]).toBeLessThan(CHANCE_CONFIG.again + 1);
    expect(log[1]?.[1]).not.toBe('shower');
  });

  it('takes its time, one thing after another, and never the same twice in a row', () => {
    const { live } = street(5);
    const log = live(2_000);
    expect(log.length).toBeGreaterThan(8);
    const { first, next } = CHANCE_CONFIG;
    expect(log[0]?.[0]).toBeGreaterThanOrEqual(first.least - 1);
    expect(log[0]?.[0]).toBeLessThanOrEqual(first.least + first.spread + 1);
    log.slice(1).forEach(([time, id], index) => {
      const [before, last] = log[index] ?? [0, ''];
      expect(time - before).toBeGreaterThan(next.least);
      expect(id).not.toBe(last);
    });
    expect(new Set(log.map(([, id]) => id)).size).toBe(4);
  });

  it('is the same for the same seed, and another for another', () => {
    expect(street(5).live(1_000)).toEqual(street(5).live(1_000));
    expect(street(5).live(1_000)).not.toEqual(street(6).live(1_000));
  });

  it('waits for whoever is busy, and looks again where there is no room for it', () => {
    const { live, events } = street(5);
    expect(live(500, false)).toEqual([]);
    for (const event of events) event.room = false;
    expect(live(300)).toEqual([]);
    for (const event of events) event.room = true;
    expect(live(CHANCE_CONFIG.again + 1)).toHaveLength(1);
  });

  it('can be asked for, but not two at a time', () => {
    const { chances } = street(5);
    expect(chances.force('tofu')).toBe(true);
    expect(chances.current).toBe('tofu');
    expect(chances.force('hat')).toBe(false);
  });
});

const far = { x: 40, z: 0 };
const settle = (thing: Loose, player = far, seconds = 8): void => {
  for (let time = 0; time < seconds && thing.state === 'moving'; time += DT) thing.step(DT, player);
};

describe('a hat on the wind', () => {
  it.each([1, 2, 3, 4, 5])('comes down in the lane, wherever it is blown to: %i', (seed) => {
    const hat = new LooseHat(LANE, createRandom(seed));
    expect(hat.canFly({ x: 0, z: 0 })).toBe(true);
    hat.escape({ x: 0, y: 1.35, z: 0 });
    let highest = 0;
    for (let time = 0; time < 6 && hat.state === 'moving'; time += DT) {
      const [x, y, z] = [hat.x, hat.y, hat.z];
      hat.step(DT, far);
      highest = Math.max(highest, hat.y);
      expect(Math.hypot(hat.x - x, hat.y - y, hat.z - z)).toBeLessThan(0.2);
      expect(hat.y).toBeGreaterThan(-0.01);
    }
    expect(highest).toBeGreaterThan(1.5);
    expect([hat.state, hat.y]).toEqual(['lying', 0]);
    expect(Math.abs(hat.z)).toBeLessThan(3);
    expect(Math.hypot(hat.x, hat.z)).toBeGreaterThan(HAT_CONFIG.room.least * 0.9);
  });

  it('hops on in front of whoever reaches for it, twice, and then lies still', () => {
    const hat = new LooseHat(LANE, createRandom(3));
    hat.escape({ x: 0, y: 1.35, z: 0 });
    settle(hat);
    let hops = 0;
    for (let turn = 0; turn < 6; turn += 1) {
      const child = { x: hat.x + 1, z: hat.z * 0.5 };
      const [x, z] = [hat.x, hat.z];
      hat.step(DT, child);
      if (hat.state !== 'moving') continue;
      hops += 1;
      settle(hat, child);
      // Away from them, not under their hands.
      expect((hat.x - x) * (x - child.x) + (hat.z - z) * (z - child.z)).toBeGreaterThanOrEqual(0);
    }
    expect(hops).toBe(HAT_CONFIG.teases.times);
  });

  it('stays on the head where there is nowhere for it to go', () => {
    const hat = new LooseHat({ floorAt: () => 0, isFree: () => false }, createRandom(1));
    expect(hat.canFly({ x: 0, z: 0 })).toBe(false);
  });
});

describe('oranges', () => {
  it('roll out of the basket to all sides, and lie where they can be picked up', () => {
    const random = createRandom(2);
    const oranges = Array.from(
      { length: ORANGE_CONFIG.count },
      (_, index) => new LooseOrange(index, LANE, random),
    );
    for (const orange of oranges) orange.escape({ x: 0, y: 0.3, z: 2 });
    for (const orange of oranges) {
      settle(orange);
      expect([orange.state, orange.y]).toEqual(['lying', ORANGE_CONFIG.radius]);
      expect(Math.abs(orange.z)).toBeLessThan(3);
      expect(orange.rolled).toBeGreaterThan(0.2);
    }
    const spread = oranges.map(({ x }) => x);
    expect(Math.max(...spread) - Math.min(...spread)).toBeGreaterThan(1);
  });
});

/** Somebody with something to lose, who writes down what they do about it. */
function loser() {
  const did: string[] = [];
  const owner: Loser & { atWork: boolean } = {
    ...{ x: 0, y: 0, z: 0, atWork: true, sells: false },
    post: { x: 0, z: 0, yaw: 0 },
    deal: () => undefined,
    deplore: () => did.push('deplore'),
    hail: () => did.push('hail'),
  };
  return { owner, did };
}

const kindOf = (id: 'hat' | 'oranges'): FavourKind => ({
  ...{ id, loose: id === 'hat' ? 'chase' : 'gather', counted: id === 'oranges' },
  pick: id === 'hat' ? 'pickHat' : 'pickOrange',
  give: id === 'hat' ? 'giveHat' : 'giveOranges',
  handings: (thanks) =>
    id === 'hat'
      ? [{ goods: 'hat', from: 'player' }]
      : [
          { goods: 'oranges', amount: 7, from: 'player' },
          { goods: 'oranges', amount: 1, from: 'dealer', taken: thanks },
        ],
});

function losing(id: 'hat' | 'oranges') {
  const { exchange, events, emit } = trading();
  const { owner, did } = loser();
  const random = createRandom(4);
  const things: Loose[] =
    id === 'hat'
      ? [new LooseHat(LANE, random)]
      : Array.from({ length: ORANGE_CONFIG.count }, (_, at) => new LooseOrange(at, LANE, random));
  const told: string[] = [];
  const favour = new Favour({
    ...{ kind: kindOf(id), things, exchange, floorAt: () => 0, emit },
    onLost: () => told.push('lost'),
    onBack: () => told.push('back'),
  });
  const child = new Child();
  const wait = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) favour.update(DT, child, STILL);
  };
  return { favour, things, child, owner, did, events, told, wait };
}

describe('a favour', () => {
  it.each(['hat', 'oranges'] as const)(
    'is lost, picked up, brought back and thanked for: %s',
    (id) => {
      const { favour, things, child, owner, did, events, told, wait } = losing(id);
      child.goTo({ x: 20, z: 0 });
      favour.begin(owner, () => ({ x: 0, y: 1, z: 0 }));
      // Nothing happens before anybody is there to see it.
      wait(3);
      expect([favour.waits, told]).toEqual([true, []]);
      child.goTo({ x: 6, z: 0 });
      wait(6);
      expect(told).toEqual(['lost']);
      expect(did).toContain('deplore');
      for (let turn = 0; turn < 40 && favour.held < things.length; turn += 1) {
        const next = things.find(({ state }) => state === 'lying');
        if (!next) throw new Error('Nothing lies about');
        child.goTo({ x: next.x + 0.4, z: next.z });
        wait(1.2);
        if (favour.distanceFrom(child.position, false) < Infinity) favour.interact(child);
      }
      expect(favour.held).toBe(things.length);
      expect(favour.carried).toBe(things.length);
      expect(favour.line).toBe('bring');
      // Not from the saddle, and not from the other end of the lane.
      child.goTo({ x: 9, z: 0 });
      expect(favour.distanceFrom(child.position, false)).toBe(Infinity);
      child.goTo({ x: 1.5, z: 0 });
      expect(favour.distanceFrom(child.position, true)).toBe(Infinity);
      expect(favour.distanceFrom(child.position, false)).toBeLessThan(FAVOUR_CONFIG.give);
      favour.interact(child);
      expect([favour.active, favour.carries, favour.carried]).toEqual([true, 'standing', 0]);
      wait(9);
      expect([favour.on, favour.active]).toEqual([false, false]);
      expect(told).toEqual(['lost', 'back']);
      expect(did.at(-1)).toBe('hail');
      expect(events.at(-1)).toBe('won');
      expect(events.includes('eat')).toBe(id === 'oranges');
      expect(things.every(({ state }) => state === 'gone')).toBe(true);
    },
  );

  it('nobody has to do: after a while they see to it themselves', () => {
    const { favour, child, owner, told, wait } = losing('oranges');
    child.goTo({ x: 6, z: 0 });
    favour.begin(owner, () => ({ x: 0, y: 1, z: 0 }));
    wait(FAVOUR_CONFIG.lies + 0.5);
    expect([favour.on, favour.line, favour.attended]).toEqual([false, 'gone', true]);
    expect(told).toEqual(['lost']);
    wait(FAVOUR_CONFIG.told + 0.1);
    expect(favour.attended).toBe(false);
  });

  it('is over without a word when they go home before anybody has seen it', () => {
    const { favour, child, owner, told, wait } = losing('hat');
    child.goTo({ x: 30, z: 0 });
    favour.begin(owner, () => ({ x: 0, y: 1, z: 0 }));
    owner.atWork = false;
    wait(0.1);
    expect([favour.on, favour.attended, told]).toEqual([false, false, []]);
  });
});

describe('a bowl of tàu hũ', () => {
  function stand(money: number) {
    const { exchange, events, emit } = trading();
    const purse = new Purse();
    purse.earn('garden', money);
    const buying = new TofuBuying(purse, exchange, emit);
    const seat = { yaw: 0, floor: 0 };
    const stall: TofuStall = {
      ...{ x: 0, z: 0.9 },
      seller: { post: { x: 0, z: 0, yaw: Math.PI }, sells: true, deal: () => undefined },
      counter: { x: 0, z: 0.9, height: 0, standing: true, ...seat },
      stool: { x: 0.5, z: 1.2, height: 0.24, ...seat, table: { x: 0, y: 0.3, z: 0.4, ring: 0 } },
    };
    const child = new Child();
    child.goTo({ x: 0, z: 1.8 });
    const wait = (seconds: number, steering = STILL): void => {
      for (let step = 0; step < seconds / DT; step += 1) buying.update(DT, child, steering);
    };
    return { buying, stall, purse, child, events, wait };
  }

  it('is there as long as she is', () => {
    const { buying, stall, child } = stand(20_000);
    expect(buying.distanceFrom(child.position, false)).toBe(Infinity);
    buying.open(stall);
    expect(buying.distanceFrom(child.position, false)).toBeLessThan(TOFU_CONFIG.reach);
    expect([buying.action, buying.amount, buying.line]).toEqual(['buyTofu', 5_000, 'call']);
    buying.close();
    expect(buying.distanceFrom(child.position, false)).toBe(Infinity);
  });

  it('is paid for, eaten with a spoon on her stool, and one gets up from it', () => {
    const { buying, stall, purse, child, events, wait } = stand(20_000);
    buying.open(stall);
    buying.interact(child);
    expect([buying.carries, buying.action]).toEqual(['standing', null]);
    wait(4);
    expect(purse.money).toBe(20_000 - TOFU_CONFIG.price);
    expect(buying.carries).toBe('dining');
    for (let turn = 0; turn < 20 && buying.line !== 'eaten'; turn += 1) {
      if (buying.action === 'spoon') buying.interact(child);
      wait(0.6);
    }
    expect(buying.line).toBe('eaten');
    expect(events.filter((event) => event === 'eat').length).toBeGreaterThan(1);
    // One bowl is what one has paid for.
    expect(buying.action).toBeNull();
    wait(1, { moveX: 0, moveY: 1, cameraYaw: 0 });
    expect([buying.active, purse.money]).toEqual([false, 15_000]);
  });

  it('is not given to whoever cannot pay, and nothing is taken for one that was not handed over', () => {
    const poor = stand(3_000);
    poor.buying.open(poor.stall);
    poor.buying.interact(poor.child);
    expect([poor.buying.active, poor.buying.line, poor.purse.money]).toEqual([
      false,
      'poor',
      3_000,
    ]);
    const { buying, stall, purse, child, wait } = stand(20_000);
    buying.open(stall);
    buying.interact(child);
    wait(0.1);
    buying.leave();
    wait(3);
    expect([buying.active, purse.money]).toEqual([false, 20_000]);
  });

  it('is kept for whoever has paid for it and had to run', () => {
    const { buying, stall, purse, child, wait } = stand(5_000);
    buying.open(stall);
    buying.interact(child);
    for (let step = 0; step < 6 / DT && purse.money > 0; step += 1) buying.update(DT, child, STILL);
    buying.leave();
    expect([buying.active, purse.money, buying.amount]).toEqual([false, 0, null]);
    buying.interact(child);
    wait(1);
    expect([buying.carries, purse.money]).toEqual(['dining', 0]);
  });
});
