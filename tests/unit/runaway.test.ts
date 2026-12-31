import { describe, expect, it } from 'vitest';
import { SOAK } from '../../src/data/ditch';
import { STOCK_CONFIG, type CareDeed } from '../../src/data/livestock';
import type { Spot } from '../../src/game/navigation/Spot';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Breakout, type Catcher } from '../../src/game/pastimes/stock/Breakout';
import { Flocking } from '../../src/game/pastimes/stock/Flocking';
import { Runaway } from '../../src/game/pastimes/stock/Runaway';
import { lies, type Yard } from '../../src/game/pastimes/stock/yardDeeds';
import { Child, DT, STILL } from './trading';
import { BACKYARD, DAYTIME, farmyard, TestBarn } from './stockYard';

const { gap } = BACKYARD.sty;
const { chase, restless, bored } = STOCK_CONFIG;

/** A pig that is grown enough to get out, and its owner in the middle of the yard. */
function restlessYard({ host = false } = {}) {
  const yard = farmyard();
  const { livestock, barn, keep, raise } = yard;
  keep('pig', 1);
  raise(3);
  const world = { quiet: true, late: false, sees: true, bran: false };
  const events: PastimeEvent[] = [];
  const told: [number, CareDeed][] = [];
  const soaked: number[] = [];
  const ins: (number | null)[] = [];
  const friends: { seat: number; feet: Spot; yaw: number }[] = [];
  const breakout = new Breakout({
    ...{ livestock, barn: () => barn, random: () => 0, sees: () => world.sees },
    ...{ quiet: () => world.quiet, late: () => world.late },
    onOut: () => void events.push('breakOut'),
    onIn: (by) => {
      ins.push(by?.seat ?? null);
      runaway.over(by ? 'friend' : 'itself');
    },
  });
  const theirs = new TestBarn();
  const strange: Yard = { barn: theirs, host: { seat: 2, name: 'Na' } };
  const runaway = new Runaway({
    ...{ breakout, emit: (event) => void events.push(event) },
    yardAt: (at) => (lies(at, BACKYARD.bounds) ? (host ? strange : yard.own) : null),
    tell: (seat, deed) => void told.push([seat, deed]),
    lures: () => world.bran,
    soil: (level) => void soaked.push(level),
  });
  const me = new Child();
  const run = (seconds: number, each?: () => void): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) {
      runaway.update(DT, me, STILL);
      each?.();
      breakout.step(DT, me.position, friends satisfies readonly Catcher[]);
      barn.pig.step(DT);
    }
  };
  /** It gets out, and stands right before the player. */
  const escape = (): void => {
    run(restless.least + 0.1);
    expect(breakout.out).toBe(true);
    [barn.pig.body.x, barn.pig.body.z] = [0, -1.5];
    run(DT);
  };
  return {
    ...{ ...yard, world, events, told, soaked, ins, friends, breakout, runaway, me, run, escape },
    theirs,
  };
}

describe('a pig that wants out', () => {
  it('waits until its owner is there and has time, and is out once a day at most', () => {
    const { breakout, runaway, world, run, events, livestock, barn } = restlessYard();
    world.quiet = false;
    run(restless.least * 2);
    expect(breakout.out).toBe(false);
    world.quiet = true;
    run(restless.least - 1);
    world.quiet = false;
    run(5);
    expect(breakout.out).toBe(false);
    world.quiet = true;
    run(1.1);
    expect([breakout.out, barn.pig.slot, events]).toEqual([true, 0, ['breakOut']]);
    expect([runaway.attended, runaway.line, runaway.subject]).toEqual([true, 'out', 'Ụt']);
    expect(livestock.restless).toBeNull();
    breakout.penned();
    run(60);
    expect(breakout.out).toBe(false);
  });

  it('goes home by itself after a while, whether anybody is there or not', () => {
    const { breakout, runaway, me, run, escape, ins, barn, livestock } = restlessYard();
    escape();
    me.goTo({ x: 0, z: 30 });
    run(bored.left - 1);
    expect(breakout.out).toBe(true);
    run(1.5);
    expect(breakout.out).toBe(false);
    run(3);
    expect([barn.pig.slot, ins, runaway.line]).toEqual([null, [null], 'bored']);
    expect(livestock.count('pig')).toBe(1);
  });

  it('is in before it is dark, or a storm breaks', () => {
    const { breakout, world, run, escape, barn } = restlessYard();
    escape();
    world.late = true;
    run(4);
    expect([breakout.out, barn.pig.slot]).toEqual([false, null]);
  });
});

describe('running after it', () => {
  it('one flies through the air, has it in one’s arms, and carries it into its sty', () => {
    const { runaway, me, run, escape, events, breakout, barn, livestock } = restlessYard();
    escape();
    expect(runaway.action).toBe('grabPig');
    runaway.interact(me);
    expect([runaway.active, runaway.carries, runaway.moment?.deed]).toEqual([
      ...[true, 'standing', 'lunge'],
    ]);
    let high = 0;
    run(chase.flight, () => (high = Math.max(high, me.position.y)));
    expect(high).toBeGreaterThan(0.25);
    run(DT * 2);
    expect(me.position.y).toBeCloseTo(0);
    expect(me.position.z).toBeLessThan(-1);
    expect([runaway.line, runaway.carries, runaway.moment?.deed]).toEqual(['held', null, 'hold']);
    expect(runaway.pace).toEqual(STOCK_CONFIG.pace.pig);
    expect(runaway.action).toBeNull();
    me.goTo(gap);
    run(1);
    expect(runaway.action).toBe('pushIn');
    // At the last moment, that is: once one puts it down it does not wriggle free any more.
    run(chase.grip - 1.4);
    expect(runaway.gauge).toBeLessThan(0.1);
    runaway.interact(me);
    expect(runaway.carries).toBe('standing');
    run(STOCK_CONFIG.push + 1);
    expect([runaway.active, runaway.line, breakout.out]).toEqual([false, 'penned', false]);
    expect(events).toEqual(['breakOut', 'lunge', 'hold', 'penned']);
    expect([barn.pig.slot, livestock.count('pig')]).toEqual([null, 1]);
  });

  it.each(['slips', 'missed'] as const)('one lies in the mud when it %s', (luck) => {
    const { runaway, me, run, escape, events, soaked, breakout, barn } = restlessYard();
    escape();
    barn.pig.luck = luck;
    runaway.interact(me);
    run(chase.flight + 0.1);
    expect([runaway.moment?.deed, runaway.carries]).toEqual(['sprawl', 'standing']);
    expect(soaked).toEqual([SOAK.muddy]);
    expect(events).toEqual(['breakOut', 'lunge', 'slip']);
    run(chase.sprawl);
    expect(runaway.active).toBe(false);
    expect(runaway.line).toBe(luck === 'slips' ? 'slipped' : 'missed');
    expect(breakout.out).toBe(true);
  });

  it('it wriggles free, sooner if one runs with it', () => {
    const held = (speed: number): number => {
      const { runaway, me, run, escape, barn } = restlessYard();
      escape();
      runaway.interact(me);
      run(chase.flight + 0.1);
      me.horizontalSpeed = speed;
      let seconds = 0;
      while (runaway.active && seconds < 20) {
        run(0.1);
        seconds += 0.1;
      }
      expect(barn.pig.doing).toBe('slips');
      expect(runaway.line).toBe('slipped');
      return seconds;
    };
    expect(held(1)).toBeCloseTo(chase.grip, 0);
    expect(held(2.7)).toBeCloseTo(chase.grip / chase.hasty, 0);
  });

  it('one does not fly over the hedge, nor into the coop', () => {
    const { runaway, me, run, escape, barn } = restlessYard();
    escape();
    barn.pig.luck = 'missed';
    for (const [from, pig] of [
      [
        { x: 0, z: -4.2 },
        { x: 0, z: -5.4 },
      ],
      [
        { x: -3, z: -3 },
        { x: -4.4, z: -3 },
      ],
    ] as const) {
      me.goTo(from);
      [barn.pig.body.x, barn.pig.body.z] = [pig.x, pig.z];
      run(DT);
      runaway.interact(me);
      run(chase.flight + chase.sprawl + 0.1);
      const { bounds, solid } = BACKYARD;
      expect(lies(me.position, bounds, -0.25)).toBe(true);
      expect(solid.some((each) => lies(me.position, each, 0.25))).toBe(false);
    }
  });

  it('it is let go of when a dog comes', () => {
    const { runaway, me, run, escape, barn, breakout } = restlessYard();
    escape();
    runaway.interact(me);
    run(chase.flight + 0.1);
    runaway.leave();
    expect([runaway.active, barn.pig.doing, breakout.loose]).toEqual([false, 'slips', true]);
  });

  it('it says when it is worn out', () => {
    const { runaway, run, escape, barn } = restlessYard();
    escape();
    expect([runaway.line, runaway.gauge]).toEqual(['out', 0]);
    barn.pig.weariness = 0.8;
    run(DT);
    expect([runaway.line, runaway.gauge]).toEqual(['tired', 0.8]);
  });

  it('it follows a bucket of bran right into its sty', () => {
    const { runaway, me, run, escape, world, barn, events, breakout } = restlessYard();
    escape();
    world.bran = true;
    run(DT * 2);
    expect([runaway.lured, runaway.action, runaway.line]).toEqual([true, null, 'lured']);
    me.goTo({ x: 2, z: 1 });
    run(2);
    me.goTo(gap);
    run(3);
    expect([breakout.out, barn.pig.slot, runaway.line]).toEqual([false, null, 'penned']);
    expect(events).toEqual(['breakOut', 'penned']);
    // And it stays behind if the bucket is put away.
    expect(runaway.lured).toBe(false);
  });
});

describe('a friend who runs after it', () => {
  function withFriend(feet: Spot) {
    const yard = restlessYard();
    yard.friends.push({ seat: 4, feet: { ...feet }, yaw: 0 });
    yard.escape();
    const [friend] = yard.friends;
    if (!friend) throw new Error('No friend');
    return { ...yard, friend };
  }

  it('has it if they are close enough, and brings it home', () => {
    const { breakout, runaway, friend, run, ins, barn } = withFriend({ x: 0, z: -4 });
    breakout.help(friend);
    expect(barn.pig.doing).toBe('bolts');
    friend.feet = { x: 0, z: -1 };
    breakout.help(friend);
    expect(barn.pig.doing).toBe('held');
    run(1);
    expect([runaway.line, runaway.action]).toEqual(['caught', null]);
    friend.feet = { ...gap };
    run(0.5);
    expect(barn.pig.body.distanceTo(gap.x, gap.z)).toBeLessThan(0.1);
    breakout.help({ ...friend, seat: 5 });
    expect(breakout.out).toBe(true);
    breakout.help(friend);
    expect([breakout.out, ins, runaway.line]).toEqual([false, [4], 'penned']);
  });

  it('has put it in as well if that is never heard, or loses it after a while', () => {
    const { breakout, friend, run, ins } = withFriend({ x: 0, z: -1 });
    breakout.help(friend);
    // It cannot use the time that it takes to put it down: at the gap it is as good as in.
    run(chase.grip - 0.5);
    friend.feet = { ...gap };
    run(2);
    expect(breakout.out).toBe(true);
    run(1);
    expect(ins).toEqual([4]);
    const other = withFriend({ x: 0, z: -1 });
    other.breakout.help(other.friend);
    other.run(chase.grip + 0.1);
    expect([other.breakout.out, other.barn.pig.doing]).toEqual([true, 'slips']);
  });

  it('asks the window of its owner whether they have it', () => {
    const { runaway, theirs, me, run, told, events, soaked } = restlessYard({ host: true });
    const look = { x: 0, y: 0, z: -1.5, facing: 0 };
    const tell = (doing: number): void => {
      theirs.pig.mirror(DT, { pig: 1, doing, ...look }, 'half');
    };
    tell(3);
    run(DT);
    expect([runaway.action, runaway.gauge, runaway.attended]).toEqual(['grabPig', null, true]);
    runaway.interact(me);
    run(chase.flight + 0.2);
    expect(told).toEqual([[2, 'catch-pig']]);
    expect(runaway.moment?.deed).toBe('sprawl');
    tell(5);
    run(DT * 2);
    expect(runaway.line).toBe('held');
    [look.x, look.z] = [gap.x, gap.z];
    tell(5);
    me.goTo(gap);
    run(0.2);
    runaway.interact(me);
    run(STOCK_CONFIG.push + 1);
    expect(told).toEqual([
      [2, 'catch-pig'],
      [2, 'catch-pig'],
    ]);
    expect([runaway.active, runaway.line, soaked]).toEqual([false, 'penned', []]);
    expect(events).toEqual(['lunge', 'hold', 'penned']);
  });

  it('lies in the mud if that says no, or nothing at all', () => {
    const { runaway, theirs, me, run, soaked } = restlessYard({ host: true });
    theirs.pig.mirror(DT, { pig: 1, doing: 3, x: 0, y: 0, z: -1.5, facing: 0 }, 'half');
    run(DT);
    runaway.interact(me);
    run(chase.flight + 1);
    expect(soaked).toEqual([]);
    run(0.8);
    expect([soaked, runaway.line, runaway.active]).toEqual([[SOAK.muddy], 'missed', false]);
  });
});

describe('the long pole', () => {
  function flock({ asleep = false } = {}) {
    const yard = farmyard();
    yard.keep('chicken', 2);
    yard.keep('duck');
    yard.barn.out = 3;
    const events: PastimeEvent[] = [];
    const flocking = new Flocking({
      yardAt: (at) => (lies(at, BACKYARD.bounds) ? yard.own : null),
      hour: () => ({ ...DAYTIME, asleep }),
      emit: (event) => void events.push(event),
    });
    const me = new Child();
    const stand = (at: Spot): number => {
      me.goTo(at);
      flocking.update(DT, me);
      return flocking.distanceFrom(me.position, false);
    };
    return { ...yard, flocking, events, me, stand };
  }

  it('drives everybody home before whoever has it, and is put back', () => {
    const { flocking, barn, me, stand, events } = flock();
    expect(stand({ x: 0, z: 0 })).toBe(Infinity);
    expect(stand(BACKYARD.pole)).toBe(0);
    expect(flocking.action).toBe('takePole');
    flocking.interact(me);
    expect([flocking.active, flocking.count, flocking.total]).toEqual([true, 0, 3]);
    stand({ x: 1, z: 1 });
    expect(barn.driver).toEqual({ x: 1, z: 1 });
    expect([flocking.action, flocking.line]).toEqual([null, 'drive']);
    barn.out = 1;
    expect(flocking.count).toBe(2);
    barn.out = 0;
    stand({ x: 1, z: 1 });
    expect(flocking.line).toBe('home');
    stand(BACKYARD.pole);
    expect(flocking.action).toBe('putPole');
    flocking.interact(me);
    expect([flocking.active, barn.driver, flocking.attended]).toEqual([false, null, true]);
    expect(events).toEqual(['take', 'done', 'take']);
    // With everybody in there is nobody to be driven.
    expect(stand(BACKYARD.pole)).toBe(Infinity);
  });

  it('stays in the yard, and at the wall while everybody sleeps', () => {
    const { flocking, barn, me, stand } = flock();
    stand(BACKYARD.pole);
    flocking.interact(me);
    stand({ x: 0, z: -7 });
    expect([flocking.active, barn.driver]).toEqual([false, null]);
    expect(flock({ asleep: true }).stand(BACKYARD.pole)).toBe(Infinity);
  });
});
