import { describe, expect, it } from 'vitest';
import { DAY_BEGINS, DAY_LENGTH } from '../../src/data/day';
import { FAIR_HOURS, FAIR_WALK, NO_STORM_AFTER } from '../../src/data/fair';
import { STORM_CONFIG } from '../../src/data/storm';
import { FairNight, nextFair, type FairSky } from '../../src/game/systems/FairNight';

const [FIRST] = FAIR_HOURS.comes;
const [LEAVES] = FAIR_HOURS.leaves;

/** One step at an hour of a day on which nothing else is on, unless told otherwise. */
const at = (day: number, time: number, sky: Partial<FairSky> = {}): FairSky => ({
  ...{ day, time, engaged: false, told: null },
  ...sky,
});

/** A whole day, a second at a time. */
function live(night: FairNight, day: number, from: number, to: number, sky: Partial<FairSky> = {}) {
  for (let time = from; time < to; time += 1) night.step(at(day, time, sky), 1);
}

describe('whether there is a fair tonight', () => {
  it('is every other evening, and said by day already', () => {
    const night = new FairNight();
    for (const [day, fair] of [
      ...([
        [1, false],
        [2, true],
        [3, false],
        [4, true],
      ] as const),
    ]) {
      night.step(at(day, 100));
      expect([day, night.tonight, night.out]).toEqual([day, fair, false]);
      night.step(at(day, 700));
      expect([day, night.out, night.on, night.open, night.plays]).toEqual([
        ...[day, fair, fair, fair, fair],
      ]);
    }
  });

  it('goes through its hours, and is over before it dawns', () => {
    const night = new FairNight();
    const told = (time: number) => {
      night.step(at(2, time));
      return [night.out, night.on, night.open, night.plays, night.parade !== null, night.staysUp];
    };
    expect(told(FIRST - 1)).toEqual([false, false, false, false, false, true]);
    expect(told(FIRST)).toEqual([true, true, false, false, false, true]);
    expect(told(FAIR_HOURS.parade[0] + 3)).toEqual([true, true, true, true, true, true]);
    expect(night.parade).toBe(3);
    expect([night.late, told(DAY_BEGINS.night - 1), night.late]).toEqual([
      ...[false, [true, true, true, true, true, true], false],
    ]);
    expect([told(DAY_BEGINS.night)[0], night.late]).toEqual([true, true]);
    expect(told(LEAVES)).toEqual([true, false, false, false, false, true]);
    // Nobody lies down for the last few seconds of the night.
    expect(told(FAIR_HOURS.over)).toEqual([false, false, false, false, false, true]);
    night.step(at(3, 0));
    expect([night.tonight, night.staysUp]).toEqual([false, false]);
  });

  it('is none on an evening of the story or of Tết, but may be called off only by day', () => {
    const night = new FairNight();
    night.step(at(2, 300, { engaged: true }));
    expect(night.tonight).toBe(false);
    // That is over by the afternoon.
    night.step(at(2, FAIR_HOURS.settled - 1));
    expect(night.tonight).toBe(true);
    night.step(at(2, FAIR_HOURS.settled));
    live(night, 2, FAIR_HOURS.settled, 700, { engaged: true });
    expect(night.tonight).toBe(true);

    const engaged = new FairNight();
    engaged.step(at(2, FAIR_HOURS.settled, { engaged: true }));
    engaged.step(at(2, 700));
    // Nor does one begin in the middle of the evening because the story is done.
    expect(engaged.out).toBe(false);
  });

  it('is found going on by whoever comes back in the middle of the evening', () => {
    const night = new FairNight();
    night.step(at(2, 800));
    expect([night.out, night.plays, night.parade]).toEqual([true, true, 48]);
    const story = new FairNight();
    story.step(at(2, 800, { engaged: true }));
    expect(story.out).toBe(false);
  });

  it('is over for whoever sleeps through it', () => {
    const night = new FairNight();
    live(night, 2, 500, 700);
    expect(night.out).toBe(true);
    night.step(at(3, 0));
    expect([night.tonight, night.out, night.staysUp]).toEqual([false, false, false]);
    live(night, 3, 0, 700);
    expect(night.out).toBe(false);
  });

  it('is what the window says that keeps the day, and stays so if that is closed', () => {
    const night = new FairNight();
    // The day of the guest is odd, the host has a fair.
    night.step(at(3, 500, { told: true }));
    expect(night.tonight).toBe(true);
    night.step(at(3, 700, { told: true }));
    expect(night.out).toBe(true);
    night.step(at(3, 701));
    expect(night.out).toBe(true);
    // Also if it is closed before anything is settled.
    const early = new FairNight();
    early.step(at(2, 500, { told: false }));
    early.step(at(2, 501));
    early.step(at(2, 700));
    expect(early.out).toBe(false);
    // The next day is a day like any other again.
    early.step(at(4, 700));
    expect(early.out).toBe(true);
  });

  it('is still held for the others while the story has the player for itself', () => {
    const night = new FairNight();
    night.step(at(2, 300, { engaged: true, apart: true }));
    expect([night.tonight, night.common]).toEqual([false, true]);
    night.step(at(2, 301, { engaged: true }));
    expect(night.common).toBe(false);
    night.step(at(3, 100, { told: true }));
    expect(night.common).toBe(true);
  });

  it('is never earlier in the day, or an earlier day, for whoever is taken to the next one', () => {
    const lit = DAY_BEGINS.evening - 2;
    for (const [day, time, then] of [
      ...([
        [1, 0, { day: 1, time: lit }],
        [2, 584, { day: 2, time: 584 }],
        [2, 800, { day: 2, time: 800 }],
        [2, LEAVES, { day: 3, time: lit }],
      ] as const),
    ])
      expect(nextFair({ day, time })).toEqual(then);
  });

  it('comes for whoever wants one, on that day only', () => {
    const night = new FairNight();
    night.step(at(3, 583));
    expect(night.tonight).toBe(false);
    night.want(3);
    night.step(at(3, 583));
    expect(night.tonight).toBe(true);
    night.step(at(3, 700));
    expect(night.out).toBe(true);
    night.step(at(5, 700));
    expect(night.out).toBe(false);
  });
});

describe('a fair while the story has hold of the day', () => {
  it('goes on to its end by a clock of its own when the day stands still', () => {
    const night = new FairNight();
    live(night, 2, 500, 660);
    let ended = 0;
    for (let second = 1; second < 600 && ended === 0; second += 1) {
      night.step(at(2, 660, { held: true, engaged: true }), 1);
      if (!night.out) ended = second;
    }
    expect(ended).toBeCloseTo(FAIR_HOURS.over - 660, -1);
    // And then it is night for them, for as long as the story takes.
    live(night, 2, 660, 661, { held: true });
    expect([night.out, night.staysUp]).toEqual([false, false]);
  });

  it('is not hurried by it, and catches up with the day little by little afterwards', () => {
    const night = new FairNight();
    live(night, 2, 500, 600);
    let time = 600;
    let last = night.time;
    const pass = (seconds: number, pace: number, held: boolean): void => {
      for (let passed = 0; passed < seconds; passed += 0.1) {
        time += pace * 0.1;
        night.step(at(2, time, { held }), 0.1);
        // It never leaps: whoever is on their way would have to.
        expect(night.time - last).toBeLessThan(0.21);
        expect(night.time).toBeGreaterThan(last);
        last = night.time;
      }
    };
    // The day rushes to the evening of the story, and stands still there for a while.
    pass(16, 11.25, true);
    expect(time).toBeGreaterThan(775);
    expect(night.time).toBeLessThan(620);
    pass(40, 0, true);
    pass(20, 1, false);
    expect(night.time).toBeLessThan(time - 90);
    pass(110, 1, false);
    expect(night.time).toBe(time);
    pass(20, 1, false);
    expect(night.time).toBe(time);
  });

  it('is as late as the day for whoever sleeps, or comes to others, in the middle of that', () => {
    const night = new FairNight();
    live(night, 2, 500, 660);
    for (let second = 0; second < 60; second += 1) night.step(at(2, 660, { held: true }), 1);
    expect(night.time).toBe(719);
    night.step(at(2, 900), 1);
    expect(night.time).toBe(900);
  });

  it('is none of its business before anybody has set out', () => {
    const night = new FairNight();
    night.step(at(2, 580));
    night.step(at(2, 580, { held: true }), 1);
    expect(night.time).toBe(580);
  });
});

describe('the hours of a fair', () => {
  it('leave time for the last thunderstorm of the day, and for everybody to get home', () => {
    const { hours, over } = STORM_CONFIG;
    expect(hours[1]).toBeLessThanOrEqual(NO_STORM_AFTER);
    expect(NO_STORM_AFTER + over).toBeLessThan(FAIR_WALK.earliest);
    expect(FAIR_HOURS.settled).toBeLessThan(FAIR_WALK.earliest);
    expect(FAIR_WALK.earliest).toBeLessThan(FIRST);
    expect(FAIR_HOURS.over).toBeLessThan(DAY_BEGINS.dawn);
    expect(FAIR_HOURS.over).toBeLessThan(DAY_LENGTH);
  });
});
