import { describe, expect, it } from 'vitest';
import {
  angleOf,
  DARKNESS,
  darknessAt,
  DAY_BEGINS,
  DAY_CONFIG,
  DAY_LENGTH,
  DAY_PARTS,
  partAt,
  timeAt,
  type DayPart,
  type DayTurn,
  type Hold,
} from '../../src/data/day';
import { DayClock } from '../../src/game/systems/DayClock';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { DayStage, type DayCompany } from '../../src/scenes/DayStage';

const DT = 1 / 60;

function pass(clock: DayClock, seconds: number, hold: Hold = 0): void {
  for (let step = 0; step < Math.round(seconds / DT); step += 1) clock.step(DT, hold);
}

const at = (time: number, day = 1): DayClock => {
  const clock = new DayClock();
  clock.restore({ day, time });
  return clock;
};

describe('the day as data', () => {
  it('has one part after the other, from sunrise to sunrise', () => {
    const begins = DAY_PARTS.map((part) => DAY_BEGINS[part]);
    expect(begins).toEqual([...begins].sort((one, other) => one - other));
    expect(begins[0]).toBe(0);
    for (const part of DAY_PARTS) expect(partAt(DAY_BEGINS[part])).toBe(part);
    expect(partAt(DAY_LENGTH - 0.01)).toBe('dawn');
  });

  it('grows dark in the evening and light at dawn, without a jump', () => {
    expect([0, DAY_CONFIG.sunset, 660, 790, DAY_LENGTH].map(darknessAt)).toEqual([0, 0, 1, 2, 0]);
    let before = darknessAt(0);
    for (let time = 1; time <= DAY_LENGTH; time += 1) {
      const dusk = darknessAt(time);
      expect(Math.abs(dusk - before), String(time)).toBeLessThan(0.05);
      before = dusk;
    }
    // Longer light than dark: the village is there to be looked at.
    const dark = DARKNESS.filter(([, dusk]) => dusk === 2).map(([time]) => time);
    expect(Math.max(...dark) - Math.min(...dark)).toBeLessThan(DAY_LENGTH / 3);
  });

  it('holds an evening of the story where it is as dark as that evening wants it', () => {
    for (const hold of [1, 2] as const) expect(darknessAt(DAY_CONFIG.held[hold])).toBe(hold);
    // Whoever naps wakes up when it is evening, but not dark yet.
    expect(partAt(DAY_CONFIG.napEnd)).toBe('evening');
    expect(darknessAt(DAY_CONFIG.napEnd)).toBeLessThan(1);
  });

  it('is told as an angle, which has no end to jump back from', () => {
    for (const time of [0, 1, 539, 540, 800, DAY_LENGTH - 0.5])
      expect(timeAt(angleOf(time))).toBeCloseTo(time, 6);
    expect(timeAt(angleOf(3) + Math.PI * 2)).toBeCloseTo(3, 6);
    expect(timeAt(angleOf(DAY_LENGTH - 1) - Math.PI * 2)).toBeCloseTo(DAY_LENGTH - 1, 6);
  });
});

describe('the clock', () => {
  it('goes on by itself, and into the next day', () => {
    const clock = new DayClock();
    expect([clock.day, clock.part, clock.isDay, clock.dusk]).toEqual([1, 'morning', true, 0]);
    pass(clock, 10);
    expect(clock.time).toBeCloseTo(10, 5);
    clock.restore({ day: 4, time: DAY_LENGTH - 1 });
    expect([clock.part, clock.isDay]).toEqual(['dawn', false]);
    pass(clock, 2);
    expect([clock.day, clock.part]).toEqual([5, 'morning']);
    expect(clock.time).toBeCloseTo(1, 1);
  });

  it('is told when another part of the day begins, once for each', () => {
    const parts: DayPart[] = [];
    const clock = new DayClock(() => parts.push(clock.part));
    clock.restore({ day: 1, time: DAY_BEGINS.evening - 1 });
    pass(clock, 3);
    expect(parts).toEqual(['evening']);
  });

  it('hurries to an evening of the story, waits there, and goes on when it is over', () => {
    for (const hold of [1, 2] as const) {
      // Half the day is skipped: before sunset one hour looks like the other.
      const clock = at(100);
      const from = DAY_CONFIG.held[hold] - DAY_CONFIG.sunset;
      pass(clock, from / DAY_CONFIG.hurry + 0.1, hold);
      expect(clock.time).toBe(DAY_CONFIG.held[hold]);
      pass(clock, 60, hold);
      expect([clock.time, clock.dusk]).toEqual([DAY_CONFIG.held[hold], hold]);
      pass(clock, 5);
      expect(clock.time).toBeCloseTo(DAY_CONFIG.held[hold] + 5, 4);
    }
  });

  it('never goes back to an evening that is darker already, nor on to morning in one', () => {
    const night = at(900);
    pass(night, 5, 1);
    expect(night.time).toBe(900);
    const dawn = at(DAY_LENGTH - 10);
    pass(dawn, 10, 2);
    expect([dawn.day, dawn.part, dawn.dusk]).toEqual([1, 'night', 2]);
    // Another window may be a little ahead, and must not see the dawn come and go.
    expect(dawn.time + DAY_CONFIG.drift).toBeLessThan(DAY_BEGINS.dawn);
    const last = at(DAY_BEGINS.dawn - 0.5);
    pass(last, 5, 2);
    expect(last.time + DAY_CONFIG.drift).toBeLessThan(DAY_BEGINS.dawn);
  });

  it('flies over somebody who sleeps, until morning or until the evening, and no further', () => {
    const night = at(800, 2);
    night.rushTo('morning', 3);
    expect(night.rushing).toBe(true);
    pass(night, 2.9);
    expect(night.day).toBe(2);
    pass(night, 0.2);
    expect([night.day, night.part, night.rushing]).toEqual([3, 'morning', false]);
    expect(night.time).toBeLessThan(0.2);
    const noon = at(300);
    noon.rushTo('evening', 2);
    pass(noon, 2.05);
    expect([noon.day, noon.part]).toEqual([1, 'evening']);
    // By then it is evening: there is nothing to fly over.
    noon.rushTo('evening', 2);
    expect(noon.rushing).toBe(false);
    noon.rushTo('morning', 3);
    noon.halt();
    pass(noon, 1);
    expect(noon.part).toBe('evening');
  });

  it('gets there whatever hour one lies down at: nobody sleeps for ever', () => {
    for (let time = DAY_BEGINS.evening; time < DAY_LENGTH; time += 7.3) {
      const clock = at(time);
      clock.rushTo('morning', 3.6);
      pass(clock, 3.7);
      expect([clock.day, clock.part, clock.rushing], String(time)).toEqual([2, 'morning', false]);
    }
    for (let time = 0; time < DAY_BEGINS.evening; time += 7.3) {
      const clock = at(time);
      clock.rushTo('evening', 2.2);
      pass(clock, 2.3);
      expect([clock.day, clock.part], String(time)).toEqual([1, 'evening']);
    }
  });

  it('follows the clock of another window, over midnight in either direction', () => {
    const clock = at(100);
    clock.follow(DT, 100.5);
    // Close enough: it goes at its own pace, and nothing jumps.
    expect(clock.time).toBeCloseTo(100 + DT, 6);
    clock.follow(DT, 700);
    expect([clock.day, clock.time]).toEqual([1, 700]);
    clock.follow(DT, 650);
    expect([clock.day, clock.time]).toEqual([1, 650]);
    clock.restore({ day: 1, time: DAY_LENGTH - 10 });
    clock.follow(DT, 5);
    expect([clock.day, clock.part]).toEqual([2, 'morning']);
    expect(clock.time).toBeCloseTo(5, 6);
  });

  it('is saved to the second, and tells the debug panel', () => {
    const clock = at(0);
    pass(clock, 12.7);
    expect(clock.save()).toEqual({ day: 1, time: 12 });
    const info: Record<string, number | string | boolean> = {};
    at(790, 3).describe(info);
    expect(info).toEqual({
      'day.count': 3,
      'day.time': 790,
      'day.part': 'night',
      'day.dusk': 2,
    });
  });
});

/** A scene with nothing in it but the day. */
function living(time: number, company: DayCompany | null = null) {
  const progress = new ProgressSystem();
  const story: { hold: Hold; restless: boolean; festive: boolean } = {
    hold: 0,
    restless: false,
    festive: false,
  };
  const turns: DayTurn[] = [];
  progress.clock.restore({ day: 1, time });
  const tet = { wakeful: false };
  const fair = { tonight: false, staysUp: false };
  const stage = new DayStage({
    progress,
    story,
    celebrating: () => tet.wakeful,
    fair,
    company: () => company,
    landAt: () => 0,
    onTurn: (turn) => turns.push(turn),
  });
  const run = (seconds: number): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) stage.step(DT);
  };
  return { progress, story, tet, fair, turns, stage, run };
}

describe('the day in the village', () => {
  it('tells of sunset, night and morning; before the list hangs nobody calls to dinner', () => {
    const { progress, turns, run } = living(DAY_BEGINS.evening - 1);
    run(2);
    expect(turns).toEqual(['dusk']);
    expect(progress.takeNews()).toEqual({ kind: 'day', turn: 'dusk', day: 1 });
    progress.clock.restore({ day: 1, time: DAY_BEGINS.night - 1 });
    run(2);
    // Dawn is not told of: the cock crows with the sun.
    progress.clock.restore({ day: 1, time: DAY_BEGINS.dawn - 1 });
    run(2);
    expect(turns).toEqual(['dusk', 'night']);
    progress.clock.restore({ day: 1, time: DAY_LENGTH - 1 });
    run(2);
    expect(turns).toEqual(['dusk', 'night', 'morning']);
  });

  it('calls to dinner over the loudspeaker once Part One is over', () => {
    const { progress, turns, run } = living(DAY_BEGINS.evening - 1);
    progress.mark('list-pinned');
    run(2);
    expect(turns).toEqual(['dinner']);
  });

  it('has fireworks to tell of at Tết, and nobody sleeps before they are over', () => {
    const { tet, stage, turns, run, progress } = living(DAY_BEGINS.night - 1);
    tet.wakeful = true;
    run(2);
    expect(turns).toEqual(['fireworks']);
    expect(progress.clock.isNight).toBe(true);
    expect(stage.asleep).toBe(false);
    tet.wakeful = false;
    expect(stage.asleep).toBe(true);
  });

  it('calls everybody to the fair, and has nobody go to bed before that is over', () => {
    const { progress, fair, stage, turns, run } = living(DAY_BEGINS.evening - 1);
    progress.mark('list-pinned');
    [fair.tonight, fair.staysUp] = [true, true];
    run(2);
    expect(turns).toEqual(['fair']);
    expect(progress.takeNews()).toEqual({ kind: 'day', turn: 'fair', day: 1 });
    progress.clock.restore({ day: 1, time: DAY_BEGINS.night - 1 });
    run(2);
    // Nobody says that the village has gone to sleep while it plays bài chòi.
    expect([turns, stage.asleep, stage.wakeful]).toEqual([['fair'], false, false]);
    fair.staysUp = false;
    expect(stage.asleep).toBe(true);
    progress.clock.restore({ day: 1, time: DAY_LENGTH - 1 });
    run(2);
    expect(turns).toEqual(['fair', 'morning']);
  });

  it('leaves an evening to the story, and does not talk to whoever sleeps', () => {
    const evening = living(DAY_BEGINS.evening - 1);
    evening.story.hold = 1;
    evening.run(2);
    expect(evening.turns).toEqual([]);
    const asleep = living(DAY_BEGINS.evening + 5);
    asleep.progress.clock.rushTo('morning', 2);
    asleep.run(2.1);
    expect(asleep.turns).toEqual(['morning']);
  });

  it('goes by the clock of the room, and by the darkest evening of all in it', () => {
    const follower = living(100, { told: 640, fair: null, hold: 0, open: false });
    follower.run(DT);
    expect(follower.progress.clock.time).toBe(640);
    const keeper = living(100, { told: null, fair: null, hold: 2, open: false });
    keeper.run(3);
    expect(keeper.progress.clock.time).toBeGreaterThan(DAY_CONFIG.sunset);
  });

  it('goes by the clock of xóm chung, but for an evening of the player’s own story', () => {
    const { progress, story, run } = living(100, { told: 640, fair: null, hold: 0, open: true });
    run(DT);
    expect(progress.clock.time).toBe(640);
    story.hold = 2;
    run(20);
    expect(progress.clock.time).toBe(DAY_CONFIG.held[2]);
    story.hold = 0;
    run(DT);
    expect(progress.clock.time).toBe(640);
  });

  it('lets the morning come although friends still speak of last night', () => {
    const company: { told: null; fair: null; hold: Hold; open: boolean } = {
      told: null,
      fair: null,
      hold: 2,
      open: false,
    };
    const { progress, run } = living(DAY_CONFIG.held[2], company);
    run(5);
    const held = progress.clock.time;
    run(5);
    expect(progress.clock.time).toBe(held);
    progress.clock.rushTo('morning', 2);
    run(2.5);
    company.hold = 0;
    run(5);
    expect([progress.clock.day, progress.clock.part]).toEqual([2, 'morning']);
  });
});
