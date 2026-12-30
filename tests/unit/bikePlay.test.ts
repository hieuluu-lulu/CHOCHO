// @vitest-environment jsdom
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { COURSE_IDS, courseOf, figureAt, gatesOf } from '../../shared/bikeCourses';
import { FIRST_RIDER } from '../../shared/bikePack';
import { BIKE_RULES } from '../../shared/bikeRace';
import { BIKE_CONFIG } from '../../src/data/bikeRace';
import { standOf } from '../../src/game/pastimes/bikes/BikePlace';
import { BIKE_GROUND as ground } from '../../src/game/world/neighborhood/bikeGround';
import { actionsWith } from './actionsWith';
import { callRace, NAV, openRace, rideOn, STEP, type Race, type Skill } from './bikePlay';

const CRUISE: Skill = { sprint: false, push: 0.1 };
const FAST: Skill = { sprint: true, push: 0.1 };
const phaseOf = ({ race }: Race): string | undefined => race.state?.phase;
const wait = (window: Race, seconds: number): void => {
  for (let step = 0; step < seconds / STEP; step += 1) window.step();
};
/** Rides until the race is over, and looks at every step of it. */
function rideHome(window: Race, skill: Skill, look: () => void = () => undefined): void {
  for (let step = 0; phaseOf(window) !== 'podium'; step += 1) {
    if (step > 300 / STEP) throw new Error('Never over');
    rideOn(window, skill);
    look();
  }
}

describe('those of the village', () => {
  it.each(COURSE_IDS.flatMap((course) => [3, 11, 28].map((seed) => [course, seed] as const)))(
    'ride %s from the line to the ribbon, whatever happens (seed %i)',
    (course, seed) => {
      const window = openRace({ seed });
      callRace(window, course);
      const line = courseOf(course);
      const { riders } = window.race.field;
      const last = riders.map(() => ({ gone: -Infinity, since: 0 }));
      let steps = 0;
      rideHome(window, CRUISE, () => {
        steps += 1;
        if (window.race.time < 1) return;
        riders.forEach(({ mood, gone, aside, body, y }, index) => {
          const seen = last[index];
          if (mood !== 'races' || !seen) return;
          const label = `${String(index)} at ${gone.toFixed(1)}`;
          // They get on all the time, a step at a time, and stay on the road.
          if (seen.gone > -Infinity) expect(gone - seen.gone, label).toBeLessThan(0.35);
          seen.since = gone > seen.gone + 0.005 ? 0 : seen.since + STEP;
          expect(seen.since, label).toBeLessThan(1);
          seen.gone = Math.max(seen.gone, gone);
          expect(Math.abs(aside), label).toBeLessThan(figureAt(line, 'rooms', gone) + 0.5);
          // Now and then is enough to see that they are not in anything.
          if (steps % 12 === 0)
            expect(NAV.world.isCircleFree(body.x, body.z, 0.25, y + 0.35, y + 1.5), label).toBe(
              true,
            );
        });
      });
      const players = window.race.state?.players ?? [];
      expect(players.filter(({ who }) => who >= FIRST_RIDER)).toHaveLength(4);
      for (const { place, time } of players) {
        expect(place).not.toBeNull();
        expect(time).not.toBeNull();
      }
      expect(players.map(({ place }) => place).sort()).toEqual([1, 2, 3, 4, 5]);
      const best = Math.min(...players.map(({ time }) => time ?? Infinity)) / 100;
      const fast = { hall: 40, fields: 75, village: 120 }[course];
      const slow = { hall: 75, fields: 125, village: 215 }[course];
      expect(best).toBeGreaterThan(fast);
      expect(best).toBeLessThan(slow);
    },
    60_000,
  );

  it('can be beaten by whoever sprints and saves their breath, not by whoever just rolls along', () => {
    const placeWith = (skill: Skill, seed: number): number => {
      const window = openRace({ seed });
      callRace(window);
      rideHome(window, skill);
      return window.race.board?.bikes?.place ?? 0;
    };
    const seeds = [3, 5, 11];
    const [fast, slow] = [FAST, CRUISE].map((skill) => seeds.map((one) => placeWith(skill, one)));
    expect(Math.min(...(fast ?? []))).toBe(1);
    expect(Math.max(...(fast ?? []))).toBeLessThanOrEqual(3);
    expect(Math.min(...(slow ?? []))).toBeGreaterThan(2);
  });
});

describe('the start', () => {
  /** How far somebody is a second and a half after the flag who pushed off at a time. */
  const startAt = (push: number | null) => {
    const window = openRace();
    callRace(window);
    while (window.race.time < 1.5) rideOn(window, { sprint: false, push });
    return { gone: window.race.pedals.track.gone, events: window.events };
  };

  it('has everybody at the line, in lanes, with a foot on the ground, before it is counted', () => {
    const window = openRace();
    callRace(window);
    while (window.race.time < -BIKE_CONFIG.settled + 0.1) window.step();
    const { ride, race } = window;
    const spots = [ride.bicycle?.position, ...race.field.riders.map(({ body }) => body)];
    expect(spots).toHaveLength(5);
    spots.forEach((spot, index) => {
      // Just behind the line, all of them, and none in front of another.
      expect(spot?.x).toBeGreaterThan(ground.arch.x);
      expect(spot?.x).toBeLessThan(ground.arch.x + 1.5);
      for (const other of spots.slice(index + 1))
        expect(
          Math.hypot((spot?.x ?? 0) - (other?.x ?? 0), (spot?.z ?? 0) - (other?.z ?? 0)),
        ).toBeGreaterThan(0.7);
    });
    // Whatever is pressed, nobody gets away before the flag.
    while (race.time < -0.02) window.step(actionsWith({ moveY: 1, sprint: true }));
    expect(race.pedals.track.gone).toBeLessThan(0.3);
    expect(race.manner.footed).toBeGreaterThan(0.5);
    // Three words and the flag.
    expect(window.events).not.toContain('begin');
    wait(window, 0.1);
    expect(window.events.filter((event) => event === 'chant')).toHaveLength(3);
    expect(window.events).toContain('begin');
  });

  it('is worth a little to whoever pushes off with the flag, and costs whoever cannot wait', () => {
    const [good, plain, early] = [startAt(0.1), startAt(null), startAt(-0.6)];
    const tooEarly = startAt(-2.4);
    expect(good.gone).toBeGreaterThan(plain.gone + 0.5);
    expect(early.gone).toBeLessThan(plain.gone - 0.5);
    expect(tooEarly.gone).toBeCloseTo(early.gone, 1);
    expect(tooEarly.gone).toBeGreaterThan(0.5);
    expect(good.events).toContain('heave');
    expect(early.events).toContain('mistaken');
  });

  it('brings the bicycle to whoever has come on foot, wherever it stands', () => {
    const window = openRace();
    const stood = window.ride.bicycle?.position.clone();
    expect(window.ride.riding).toBe(false);
    callRace(window);
    window.step();
    expect(window.ride.riding).toBe(true);
    expect(window.ride.bicycle?.position.distanceTo(stood ?? new Vector3())).toBeGreaterThan(3);
  });

  it('is called off when a storm comes up, and says so', () => {
    const window = openRace();
    callRace(window);
    wait(window, 2);
    window.sky.storm = true;
    window.step();
    expect(window.race.active).toBe(false);
    expect(window.race.state).toBeNull();
    expect(window.race.attended).toBe(true);
    expect(window.race.line).toBe('called-off');
    expect(window.race.distanceFrom(window.player.position, false)).toBe(Infinity);
    wait(window, 6);
    expect(window.race.attended).toBe(false);
  });

  it('is ridden to the end when the storm comes up on the way, and not called again in it', () => {
    const window = openRace();
    const { race, sky } = window;
    callRace(window);
    while (race.time < 5) rideOn(window, CRUISE);
    [sky.storm, sky.wet] = [true, 1];
    rideHome(window, CRUISE);
    expect(race.board?.bikes?.time).toBeGreaterThan(0);
    while (phaseOf(window) === 'podium') window.step();
    wait(window, 0.5);
    expect(race.active).toBe(false);
    expect(race.state).toBeNull();
    expect(race.distanceFrom(window.player.position, false)).toBe(Infinity);
  });

  it('is not to be had while the village sleeps', () => {
    const window = openRace();
    window.step();
    expect(window.race.distanceFrom(window.player.position, false)).toBeLessThan(1);
    window.sky.open = false;
    window.step();
    expect(window.race.deserted).toBe(true);
    expect(window.race.distanceFrom(window.player.position, false)).toBe(Infinity);
  });
});

describe('on the way', () => {
  it('puts whoever leaves the road, or falls off, back at the last gate', () => {
    const window = openRace();
    const { race, ride } = window;
    callRace(window);
    while (race.pedals.track.gates < 2) rideOn(window, CRUISE);
    const at = race.pedals.track.gone;
    // Off, and gone from the bicycle: in a moment they sit on it again, on the road.
    ride.dismount();
    expect(ride.riding).toBe(false);
    wait(window, 2);
    expect(ride.riding).toBe(true);
    expect(race.pedals.track.off).toBe(0);
    expect(race.pedals.track.gone).toBeLessThan(at + 1);
    expect(race.pedals.track.gates).toBe(2);
    expect(window.camera.cuts).toBeGreaterThan(0);
    rideHome(window, CRUISE);
    expect(race.board?.bikes?.place).toBeGreaterThan(0);
  });

  it('costs breath to sprint, and gives it back', () => {
    const window = openRace();
    const { breath } = window.race.pedals;
    callRace(window);
    while (window.race.time < 5) rideOn(window, { sprint: true, push: null });
    const low = breath.left;
    expect(low).toBeLessThan(0.6);
    while (window.race.time < 9) rideOn(window, { sprint: false, push: null });
    expect(breath.left).toBeGreaterThan(low + 0.25);
  });

  it('has whoever is ahead move over for the bell', () => {
    const window = openRace();
    const { race } = window;
    callRace(window);
    while (race.time < 10) rideOn(window, CRUISE);
    const { gone } = race.pedals.track;
    const ahead = race.field.riders
      .filter((rider) => rider.gone > gone && rider.gone < gone + BIKE_CONFIG.bell.reach)
      .sort((one, other) => one.gone - other.gone)[0];
    // With this seed somebody is close by then.
    if (!ahead) throw new Error('Nobody ahead');
    const { aside } = ahead;
    const [mine] = [race.pedals.track.aside];
    race.ring();
    while (race.time < 11.2) rideOn(window, CRUISE);
    expect(Math.abs(ahead.aside - mine)).toBeGreaterThan(Math.abs(aside - mine) - 0.05);
    expect(Math.abs(ahead.aside - aside)).toBeGreaterThan(0.1);
  });

  it('is not given up by accident', () => {
    const window = openRace();
    const { race } = window;
    callRace(window);
    while (race.time < 3) rideOn(window, CRUISE);
    race.interactOther();
    expect(race.active).toBe(true);
    expect(race.line).toBe('giveUp');
    race.interactOther();
    expect(race.active).toBe(false);
    expect(race.state).toBeNull();
  });
});

describe('the end', () => {
  it('honours everybody at their place, and lets them ride again', () => {
    const window = openRace();
    const { race, player, ride } = window;
    callRace(window);
    rideHome(window, FAST);
    window.step();
    expect(ride.riding).toBe(false);
    expect(race.carries).toBe('standing');
    const place = race.board?.bikes?.place ?? 0;
    const mine = standOf(ground, place);
    expect(player.position.x).toBeCloseTo(mine.x, 1);
    expect(player.position.z).toBeCloseTo(mine.z, 1);
    wait(window, 2);
    // Everybody else has a place of their own, the first three up on the crates.
    const places = race.field.riders.map((rider) => {
      const stand = standOf(ground, rider.place ?? 0);
      expect(Math.hypot(rider.body.x - stand.x, rider.body.z - stand.z)).toBeLessThan(0.05);
      if ((rider.place ?? 9) <= 3) expect(rider.y).toBeGreaterThan(0.1);
      return rider.place;
    });
    expect([...places, place].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(window.events).toContain('done');
    while (phaseOf(window) === 'podium') window.step();
    wait(window, 1);
    expect(race.carries).toBeNull();
    expect(player.position.y).toBeLessThan(0.2);
    expect(race.action).toBe('againBikes');
    race.interact();
    while (phaseOf(window) === 'gather') window.step();
    expect(phaseOf(window)).toBe('ready');
    expect(ride.riding).toBe(true);
  });

  it('keeps the best time of each course', () => {
    const window = openRace();
    const { race, times } = window;
    callRace(window);
    rideHome(window, FAST);
    const time = race.board?.bikes?.time ?? 0;
    expect(times.known.get('hall')).toBe(time);
    expect(race.board?.bikes?.record).toBe(true);
    // Slower the second time: the board keeps what it has.
    while (phaseOf(window) === 'podium') window.step();
    race.interact();
    while (phaseOf(window) === 'gather') window.step();
    rideHome(window, CRUISE);
    expect(race.board?.bikes?.time).toBeGreaterThan(time);
    expect(race.board?.bikes?.record).toBe(false);
    expect(times.known.get('hall')).toBe(time);
    expect(times.known.has('village')).toBe(false);
  });

  it('comes for whoever is still on the way, forty-five seconds after the first', () => {
    const window = openRace();
    const { race } = window;
    callRace(window);
    let first: number | null = null;
    const slow: Skill = { sprint: false, push: null, pace: 0.4 };
    while (phaseOf(window) !== 'podium') {
      rideOn(window, slow);
      if (first === null && race.state?.players.some(({ time }) => time !== null))
        first = race.time;
      if (race.time > 0 && phaseOf(window) === 'race')
        expect(race.time - (first ?? race.time)).toBeLessThan(BIKE_RULES.close + 1.5);
    }
    // The last is cheered as well: they have a place, and no time.
    expect(race.board?.bikes).toMatchObject({ place: 5, time: null });
    expect(race.pedals.track.gates).toBeLessThan(gatesOf(courseOf('hall')));
    expect(race.line).toBe('cheered');
    expect(window.events).not.toContain('done');
  });
});
