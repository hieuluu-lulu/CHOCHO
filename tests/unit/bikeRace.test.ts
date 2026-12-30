import { describe, expect, it } from 'vitest';
import {
  COURSE_IDS,
  courseOf,
  figureAt,
  follow,
  gateAt,
  gatesOf,
  pointOn,
  type CourseId,
} from '../../shared/bikeCourses';
import { BikePack, FIRST_RIDER, isVillager, PACK, RIDER_COUNT } from '../../shared/bikePack';
import {
  BIKE_RULES,
  BikeGame,
  placeInLane,
  playBikes,
  readBikeRequest,
  readBikeState,
  type BikePlayer,
} from '../../shared/bikeRace';
import { createRandom } from '../../src/utils/createRandom';

const TICK = 0.2;

function open(present = 1, seed = 7) {
  const game = new BikeGame({ random: createRandom(seed), present: () => present });
  let clock = 0;
  const run = (seconds: number): void => {
    for (let left = seconds; left > 1e-9; left -= TICK) {
      game.update(Math.min(left, TICK));
      if (game.state?.phase === 'race') clock += Math.min(left, TICK);
    }
  };
  const player = (who: number): BikePlayer => {
    const found = game.state?.players.find((one) => one.who === who);
    if (!found) throw new Error(`Nobody has the number ${String(who)}`);
    return found;
  };
  /** Everybody is off, and the first second of the race has not gone by yet. */
  const start = (...people: number[]): void => {
    for (const who of people) game.call(who);
    for (let i = 0; i < 400 && game.state?.phase !== 'race'; i += 1) game.update(0.1);
    clock = 0;
  };
  /** They ride at so many meters a second, and tell every gate at the right moment. */
  const ride = (seconds: number, speeds: Readonly<Record<number, number>>): void => {
    for (let i = 0; i < Math.round(seconds / TICK); i += 1) {
      const course = courseOf(game.state?.course ?? 'fields');
      run(TICK);
      for (const [who, speed] of Object.entries(speeds)) {
        const me = game.state?.players.find((one) => one.who === Number(who));
        if (game.state?.phase !== 'race' || me?.role !== 'rides') continue;
        const due = gateAt(course, me.gates) / speed;
        if (due <= clock) game.gate(Number(who), me.gates, Math.round(due * 100));
      }
    }
  };
  /** On they ride until the phase is over; fails if it never is. */
  const finish = (speeds: Readonly<Record<number, number>>): void => {
    for (let i = 0; i < 2500 && game.state?.phase === 'race'; i += 1) ride(TICK, speeds);
    expect(game.state?.phase).toBe('podium');
  };
  return { game, run, start, ride, finish, player, clock: () => clock };
}

describe('the courses', () => {
  it.each(COURSE_IDS)('%s runs round and has its gates in order', (id) => {
    const course = courseOf(id);
    const { xs, zs, lap, gates } = course;
    expect(
      Math.hypot((xs.at(-1) ?? 0) - (xs[0] ?? 9), (zs.at(-1) ?? 0) - (zs[0] ?? 9)),
    ).toBeLessThan(0.01);
    expect(gates.at(-1)).toBeCloseTo(lap, 6);
    for (let gate = 1; gate < gatesOf(course); gate += 1)
      expect(gateAt(course, gate) - gateAt(course, gate - 1)).toBeGreaterThan(12);
    expect(gateAt(course, gatesOf(course) - 1)).toBeCloseTo(course.length, 6);
  });

  it.each(COURSE_IDS)('%s: a spot beside the line is found again', (id) => {
    const course = courseOf(id);
    const [point, found] = [
      { x: 0, z: 0, yaw: 0 },
      { gone: 0, aside: 0 },
    ];
    for (let gone = 1; gone < course.length - 2; gone += 7.3) {
      const aside = Math.sin(gone) * 0.7;
      pointOn(course, gone, aside, point);
      follow(course, point.x, point.z, gone - 6, gone + 6, found);
      expect(Math.abs(found.gone - gone)).toBeLessThan(0.7);
      expect(Math.abs(found.aside - aside)).toBeLessThan(0.15);
    }
  });

  it('is a minute for the short one, more for the usual one, and nearly three for the long one', () => {
    expect(courseOf('fields').length / 6).toBeGreaterThan(90);
    expect(courseOf('fields').length / 6).toBeLessThan(120);
    expect(courseOf('hall').length / 6).toBeGreaterThan(45);
    expect(courseOf('hall').length / 6).toBeLessThan(70);
    expect(courseOf('village').length / 6).toBeGreaterThan(120);
    expect(courseOf('village').length / 6).toBeLessThan(180);
  });
});

describe('those of the village', () => {
  const race = (id: CourseId, seed: number, against: number | null) => {
    const course = courseOf(id);
    const pack = new BikePack(course, createRandom(seed));
    for (let at = 0; at < RIDER_COUNT; at += 1)
      pack.add(FIRST_RIDER + at, -placeInLane(at + 1).behind);
    return { course, pack, against };
  };

  it.each(COURSE_IDS)('all ride %s to its end, whatever the day', (id) => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const { course, pack } = race(id, seed, null);
      const before = new Map<number, number>();
      for (let second = 0; second < BIKE_RULES.limits[id]; second += 1) {
        pack.ride(1, null);
        for (let at = 0; at < RIDER_COUNT; at += 1) {
          const [who, was] = [FIRST_RIDER + at, before.get(at) ?? -10];
          const gone = pack.goneOf(who);
          expect(gone).toBeGreaterThanOrEqual(was - 1e-9);
          expect(gone - was).toBeLessThan(second === 0 ? 11 : PACK.fastest + 0.1);
          before.set(at, gone);
        }
      }
      const times = Array.from({ length: RIDER_COUNT }, (_, at) => pack.timeOf(FIRST_RIDER + at));
      const usual = course.length / 6;
      for (const time of times) {
        expect(time).toBeGreaterThan(usual * 0.7);
        expect(time).toBeLessThan(usual * 1.3);
      }
      // They do not all ride alike.
      expect(new Set(times.map((time) => Math.round((time ?? 0) * 10))).size).toBeGreaterThan(2);
    }
  });

  it('do not ride side by side where there is only room for one', () => {
    for (let seed = 1; seed <= 4; seed += 1) {
      const { course, pack } = race('village', seed, null);
      for (let step = 0; step < 1800; step += 1) {
        pack.ride(0.1, null);
        const gone = Array.from({ length: RIDER_COUNT }, (_, at) => pack.goneOf(FIRST_RIDER + at));
        gone.sort((one, other) => one - other);
        gone.forEach((here, index) => {
          const next = gone[index + 1];
          if (next === undefined || here < 4 || next > course.length) return;
          if (figureAt(course, 'rooms', here) < 0.6 && figureAt(course, 'rooms', next) < 0.6)
            expect(next - here).toBeGreaterThan(1.3);
        });
      }
    }
  });

  it('wait a little for whoever is slow, and never leap', () => {
    const { pack } = race('village', 3, 0);
    const { pack: free } = race('village', 3, null);
    for (let second = 0; second < 90; second += 1) {
      pack.ride(1, second * 3);
      free.ride(1, null);
    }
    const [slow, usual] = [pack.goneOf(FIRST_RIDER + 2), free.goneOf(FIRST_RIDER + 2)];
    expect(slow).toBeLessThan(usual - 15);
    expect(slow).toBeGreaterThan(usual * 0.85);
  });
});

describe('the start', () => {
  it('fills up the field with those of the village, in lanes of their own', () => {
    const { game, start } = open();
    start(0);
    const { players = [], phase } = game.state ?? {};
    expect(phase).toBe('race');
    expect(players.map(({ who }) => who).sort()).toEqual([0, 64, 65, 66, 67]);
    expect(new Set(players.map(({ lane }) => lane)).size).toBe(BIKE_RULES.field);
    expect(players.every(({ role }) => role === 'rides')).toBe(true);
    // Whoever plays stands in front.
    expect(players.find(({ who }) => who === 0)?.lane).toBe(0);
  });

  it('lets one of them ride along among many, and none with eight', () => {
    const six = open(6);
    six.start(0, 1, 2, 3, 4, 5);
    expect(six.game.state?.players.filter(({ who }) => isVillager(who))).toHaveLength(1);
    const nine = open(9);
    nine.start(0, 1, 2, 3, 4, 5, 6, 7, 8);
    const riding = nine.game.state?.players.filter(({ role }) => role === 'rides') ?? [];
    expect(riding.map(({ who }) => who)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(nine.player(8).role).toBe('waits');
  });

  it('puts whoever was one too many first into the next race', () => {
    const { game, start, player } = open(9);
    start(0, 1, 2, 3, 4, 5, 6, 7, 8);
    for (let who = 0; who < 8; who += 1) game.quit(who);
    expect(game.state?.phase).toBe('gather');
    start(0, 1, 2, 3, 4, 5, 6, 7, 8);
    expect(player(8).role).toBe('rides');
  });

  it('lets whoever has opened it choose the course, until it begins', () => {
    const { game, start } = open(2);
    game.call(3);
    game.call(5);
    game.turn(5);
    expect(game.state?.course).toBe('fields');
    game.turn(3);
    expect(game.state?.course).toBe('village');
    start();
    game.turn(3);
    expect(game.state?.course).toBe('village');
    // Once they are gone it is up to the next one.
    game.quit(3);
    expect(game.state?.phase).toBe('race');
  });

  it('is told a second ahead, so that all windows ride the same', () => {
    const { game, start, run } = open();
    game.call(0);
    for (let i = 0; i < 400 && game.state?.phase !== 'ready'; i += 1) game.update(0.1);
    const waits = game.state?.players.filter(({ who }) => isVillager(who)) ?? [];
    for (const { from, to } of waits) {
      expect(from).toBeLessThan(0);
      expect(to).toBeGreaterThanOrEqual(from);
    }
    start();
    for (let second = 0; second < 20; second += 1) {
      const ends = game.state?.players.map(({ to }) => to);
      run(1);
      expect(game.state?.players.map(({ from }) => from)).toEqual(ends);
    }
  });
});

describe('the gates', () => {
  it('count in their order only', () => {
    const { game, start, run, player } = open();
    start(0);
    run(6);
    game.gate(0, 1, 600);
    expect(player(0).gates).toBe(0);
    game.gate(0, 0, 600);
    expect(player(0).gates).toBe(1);
    game.gate(0, 0, 610);
    expect(player(0).gates).toBe(1);
  });

  it('do not count for whoever is faster than one can ride', () => {
    const { game, start, run, player, clock } = open();
    start(0);
    run(1);
    game.gate(0, 0, 100);
    expect(player(0).gates).toBe(0);
    run(5);
    game.gate(0, 0, Math.round(clock() * 100));
    expect(player(0).gates).toBe(1);
    // The next one is seventeen meters on.
    game.gate(0, 1, Math.round(clock() * 100) + 30);
    expect(player(0).gates).toBe(1);
  });

  it('take no time from the future, nor one that is long past', () => {
    const { game, start, run, player } = open();
    start(0);
    run(6);
    game.gate(0, 0, 900);
    expect(player(0).gates).toBe(0);
    run(10);
    // Whoever pretends to have been there long ago gains no more than a slow line may cost.
    game.gate(0, 0, 400);
    run(0.6);
    game.gate(0, 1, 640);
    expect(player(0).gates).toBe(1);
  });

  it('are nothing to whoever does not ride', () => {
    const { game, start, run, player } = open(1);
    start(0);
    game.call(4);
    run(8);
    game.gate(4, 0, 800);
    expect(player(4)).toMatchObject({ role: 'waits', gates: 0 });
  });
});

describe('the end', () => {
  it('goes by the time, and pays the first three', () => {
    const { game, start, finish, player } = open(2);
    start(0, 1);
    finish({ 0: 6.9, 1: 6 });
    const [first, second] = [player(0), player(1)];
    expect(first.time).toBeCloseTo((courseOf('fields').length / 6.9) * 100, -1);
    expect(second.time ?? 0).toBeGreaterThan(first.time ?? Infinity);
    const placed = (game.state?.players ?? []).map(({ place }) => place).sort();
    expect(placed).toEqual([1, 2, 3, 4, 5]);
    for (const { place, time, points } of game.state?.players ?? [])
      expect(points).toBe(time === null ? 0 : (BIKE_RULES.points[(place ?? 9) - 1] ?? 0));
  });

  it('places whoever was told later before whoever was slower', () => {
    const { game, start, ride, run, player, clock } = open(2);
    start(0, 1);
    const last = gatesOf(courseOf('fields')) - 1;
    for (let gate = 0; gate < last; gate += 1) {
      ride(0, {});
      while (clock() < gateAt(courseOf('fields'), gate) / 7) run(TICK);
      for (const who of [0, 1]) game.gate(who, gate, Math.round(clock() * 100));
    }
    while (clock() < courseOf('fields').length / 7) run(TICK);
    const now = Math.round(clock() * 100);
    game.gate(0, last, now);
    expect(player(0).place).toBe(1);
    game.gate(1, last, now - 20);
    expect(player(1).place).toBe(1);
    expect(player(0).place).toBe(2);
  });

  it('comes a minute after the first one for whoever is still on the way', () => {
    const { game, start, ride, player } = open(2);
    start(0, 1);
    ride(courseOf('fields').length / 7 + 3, { 0: 7, 1: 3 });
    expect(game.state).toMatchObject({ phase: 'race', closing: true });
    expect(game.left).toBeLessThan(BIKE_RULES.close);
    ride(BIKE_RULES.close + 1, { 1: 3 });
    expect(game.state?.phase).toBe('podium');
    expect(player(1)).toMatchObject({ role: 'home', time: null, place: 5, points: 0 });
  });

  it('comes even if somebody never gets there', () => {
    const { start, finish, player, clock } = open();
    start(0);
    finish({});
    expect(clock()).toBeLessThan(BIKE_RULES.limits.fields);
    expect(player(0)).toMatchObject({ place: 5, time: null });
  });

  it('asks who rides next, and closes if nobody does', () => {
    const { game, start, finish, run } = open();
    start(0);
    finish({ 0: 6.5 });
    run(BIKE_RULES.podium + 0.4);
    expect(game.state?.phase).toBe('gather');
    expect(game.state?.players.every(({ role, lane }) => role === 'waits' && lane === null)).toBe(
      true,
    );
    run(BIKE_RULES.gather + 1);
    expect(game.state).toBeNull();
  });
});

describe('leaving', () => {
  it('ends the race with the last one who rides', () => {
    const { game, start, run } = open(2);
    start(0, 1);
    game.call(2);
    run(5);
    game.quit(0);
    expect(game.state?.phase).toBe('race');
    game.quit(1);
    // Whoever only looks on is asked at once whether they want to ride.
    expect(game.state?.phase).toBe('gather');
    game.quit(2);
    expect(game.state).toBeNull();
  });

  it('does not keep those who are home waiting for whoever has gone', () => {
    const { game, start, ride } = open(2);
    start(0, 1);
    ride(courseOf('fields').length / 6.8 + 8, { 0: 6.8, 1: 2 });
    expect(game.left).toBeGreaterThan(20);
    game.quit(1);
    expect(game.left).toBeLessThanOrEqual(BIKE_RULES.patience);
  });

  it('lets whoever comes late look on, and ride in the next one', () => {
    const { game, start, run, player } = open(2);
    start(0);
    run(4);
    game.call(1);
    expect(player(1).role).toBe('waits');
    game.quit(0);
    game.call(1);
    expect(player(1).role).toBe('ready');
  });
});

describe('over the wire', () => {
  it('reads what it has told', () => {
    const { game, start, ride } = open(2);
    start(0, 1);
    for (let i = 0; i < 30; i += 1) {
      ride(3, { 0: 6.9, 1: 5 });
      const { state } = game;
      if (state) expect(readBikeState(JSON.parse(JSON.stringify(state)))).toEqual(state);
    }
  });

  it('takes nothing that makes no sense', () => {
    expect(readBikeRequest({ act: 'gate', gate: 2, time: 1234 })).toEqual({
      ...{ act: 'gate', gate: 2, time: 1234 },
    });
    for (const sent of [
      { act: 'win', gate: 0, time: 0 },
      { act: 'gate', gate: -1, time: 0 },
      { act: 'gate', gate: 1.5, time: 0 },
      { act: 'gate', gate: 1, time: Number.NaN },
      { act: 'gate' },
    ])
      expect(readBikeRequest(sent)).toBeNull();
    const { game, start } = open();
    start(0);
    const { state } = game;
    for (const wrong of [
      { course: 'moon' },
      { phase: 'pull' },
      { left: 'soon' },
      { players: [{ who: 0 }] },
      { closing: 1 },
    ])
      expect(readBikeState({ ...state, ...wrong })).toBeNull();
  });

  it('plays what was asked for', () => {
    const { game } = open(2);
    playBikes(game, 0, { act: 'call', gate: 0, time: 0 });
    playBikes(game, 0, { act: 'turn', gate: 0, time: 0 });
    expect(game.state?.course).toBe('village');
    playBikes(game, 0, { act: 'quit', gate: 0, time: 0 });
    expect(game.state).toBeNull();
  });
});
