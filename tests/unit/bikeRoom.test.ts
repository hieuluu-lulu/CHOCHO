// @vitest-environment jsdom
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { courseOf, gatesOf } from '../../shared/bikeCourses';
import { isVillager } from '../../shared/bikePack';
import { BIKE_RULES, type BikeState } from '../../shared/bikeRace';
import type { Fellow } from '../../src/game/pastimes/group/Fellow';
import { BIKE_GROUND } from '../../src/game/world/neighborhood/bikeGround';
import { RoomClient } from '../../src/net/RoomClient';
import { callRace, openRace, rideOn, STEP, type Race, type Skill } from './bikePlay';
import { createHall } from './fakeRoom';
import { createWires } from './fakeWires';

const NAMES = ['Tí Nị', 'Na Na', 'Sáu'];
const CRUISE: Skill = { sprint: false, push: 0.1 };

type Window = Race & { readonly room: RoomClient; readonly name: string };

/** So many windows in one room, each with a player on the real map, who see each other ride. */
async function windowsOf(count: number) {
  const { hall, clock } = createHall();
  const wires = createWires(hall);
  const windows: Window[] = [];
  const enter = async (name: string): Promise<Window> => {
    const room = new RoomClient(wires.open);
    const code = windows[0]?.room.getSnapshot().code;
    const isIn = await (code ? room.join(code, name) : room.create(name));
    if (!isIn) throw new Error(`${name} is not let in`);
    room.setAway(false);
    const window: Window = {
      ...openRace({
        ...{ seed: 7, room, seat: () => room.seat },
        fellows: () =>
          windows.flatMap((one): Fellow[] =>
            one === window || one.room.seat === null
              ? []
              : [{ seat: one.room.seat, name: one.name, feet: one.player.position, yaw: 0 }],
          ),
      }),
      ...{ room, name },
    };
    windows.push(window);
    return window;
  };
  for (const name of NAMES.slice(0, count)) await enter(name);
  const step = (skills: readonly (Skill | null)[] = []): void => {
    clock.now += STEP;
    hall.tick(STEP);
    windows.forEach((window, index) => {
      const skill = skills[index];
      if (skill) rideOn(window, skill);
      else window.step();
    });
  };
  const until = (what: string, so: () => boolean, skills?: readonly (Skill | null)[]): void => {
    for (let steps = 0; !so(); steps += 1) {
      if (steps > 260 / STEP) throw new Error(`Never happened: ${what}`);
      step(skills);
    }
  };
  /** Everybody puts their name down, and the race is about to start. */
  const lineUp = (): void => {
    for (const { race } of windows) {
      step();
      race.interact();
    }
    until('at the line', () => windows.every(({ race }) => race.state?.phase === 'ready'));
  };
  /** The race as the first window has it: it is what the referee has said. */
  const said = (): BikeState => {
    const { state } = windows[0]?.race ?? {};
    if (!state) throw new Error('No race');
    return state;
  };
  return { windows, enter, step, until, lineUp, said, wires };
}

const at = <T>(list: readonly T[], index: number): T => {
  const one = list[index];
  if (one === undefined) throw new Error(`No ${String(index)}`);
  return one;
};
const player = ({ race }: Window, who: number) => race.playerOf(who);

describe('a race in a room', () => {
  it('starts in the same moment in three windows, and has the village ride the same in all', async () => {
    const { windows, step, until, lineUp, said } = await windowsOf(3);
    lineUp();
    // Everybody has a lane of their own, and some of the village ride along for company.
    const lanes = said().players.map(({ lane }) => lane);
    expect(new Set(lanes).size).toBe(BIKE_RULES.field);
    expect(said().players.filter(({ who }) => isVillager(who))).toHaveLength(2);
    until('off', () => at(windows, 0).race.time > 0);
    for (const { race } of windows) expect(Math.abs(race.time)).toBeLessThan(0.1);
    const skills = [CRUISE, { ...CRUISE, pace: 0.9 }, { sprint: true, push: 0.1 }];
    for (let second = 0; second < 20; second += 1) {
      for (let steps = 0; steps < 60; steps += 1) step(skills);
      const [mine, ...others] = windows.map(({ race }) => race);
      for (const race of others) {
        expect(Math.abs(race.time - (mine?.time ?? 0))).toBeLessThan(0.1);
        race.field.riders.forEach((rider, index) => {
          const same = mine?.field.riders[index];
          expect(rider.mood).toBe(same?.mood);
          if (rider.mood === 'races')
            expect(Math.abs(rider.gone - (same?.gone ?? 0))).toBeLessThan(0.6);
        });
      }
      // Each window knows where the others are on the course.
      for (const { race } of windows)
        expect(race.board?.bikes?.order).toHaveLength(BIKE_RULES.field);
    }
    until('it is over', () => said().phase === 'podium', skills);
    step();
    const places = windows.map((window) =>
      windows.map(({ room }) => player(window, room.seat ?? -1)?.place),
    );
    // All have the same places, and whoever sprinted was before whoever dawdled.
    expect(places[1]).toEqual(places[0]);
    expect(places[2]).toEqual(places[0]);
    expect(at(at(places, 0), 2) ?? 9).toBeLessThan(at(at(places, 0), 1) ?? 0);
    for (const { events, times } of windows) {
      expect(events).toContain('done');
      expect(times.known.has('fields')).toBe(true);
    }
    for (const { room } of windows) room.leave();
  }, 60_000);

  it('believes what a window tells of its own rider only, and in order', async () => {
    const { windows, step, until, lineUp } = await windowsOf(2);
    const [ti, na] = [at(windows, 0), at(windows, 1)];
    lineUp();
    until('off', () => ti.race.time > 0.2);
    const last = gatesOf(courseOf('fields')) - 1;
    ti.room.askBikes({ act: 'gate', gate: last, time: 900 });
    ti.room.askBikes({ act: 'gate', gate: 0, time: 20 });
    step();
    expect(player(na, ti.room.seat ?? -1)).toMatchObject({ gates: 0, role: 'rides' });
    until('through the first gate', () => ti.race.pedals.track.gates === 1, [CRUISE, CRUISE]);
    step([CRUISE, CRUISE]);
    expect(player(na, ti.room.seat ?? -1)?.gates).toBe(1);
  });

  it('goes on without whoever leaves in the middle of it', async () => {
    const { windows, step, until, lineUp, said } = await windowsOf(3);
    const [ti, na, sau] = [at(windows, 0), at(windows, 1), at(windows, 2)];
    lineUp();
    until('on the way', () => ti.race.time > 6, [CRUISE, CRUISE, CRUISE]);
    // Tí has opened it, and closes their window; Sáu gives up.
    const seat = ti.room.seat ?? -1;
    ti.room.leave();
    sau.race.interactOther();
    sau.race.interactOther();
    step([CRUISE, CRUISE, null]);
    expect(ti.race.state).toBeNull();
    expect(ti.race.pedals.steers).toBe('free');
    expect(player(na, seat)).toBeNull();
    expect(sau.race.active).toBe(false);
    expect(sau.race.state?.phase).toBe('race');
    until('na is through', () => player(na, na.room.seat ?? -1)?.role === 'home', [
      ...[null, CRUISE, null],
    ]);
    until('and honoured', () => na.race.state?.phase === 'podium', [null, null, null]);
    expect(na.race.board?.bikes?.place).toBeGreaterThan(0);
    expect(() => said()).toThrow();
    // The next one is for whoever is left to open; the course is theirs to choose now.
    until('who rides next', () => na.race.state?.phase === 'gather');
    na.race.interact();
    step();
    expect(na.race.other).toBe('turnCourse');
  });

  it('lets whoever comes late look on and cheer, and ride in the next one', async () => {
    const { windows, enter, step, until, said } = await windowsOf(1);
    const ti = at(windows, 0);
    step();
    ti.race.interact();
    ti.race.interact();
    until('on the way', () => ti.race.time > 5, [CRUISE]);
    const na = await enter('Na Na');
    step([CRUISE]);
    expect(na.race.state?.phase).toBe('race');
    expect(na.race.active).toBe(false);
    expect(na.race.action).toBe('joinBikes');
    na.race.interact();
    step([CRUISE]);
    expect(na.race.line).toBe('nextRace');
    expect(na.race.rides).toBe(false);
    // They see the village ride where it does.
    for (let steps = 0; steps < 90; steps += 1) step([CRUISE]);
    na.race.field.riders.forEach((rider, index) => {
      const same = ti.race.field.riders[index];
      if (rider.mood === 'races')
        expect(Math.abs(rider.gone - (same?.gone ?? 0))).toBeLessThan(0.6);
    });
    until('the next one', () => said().phase === 'gather' && said().round === 1, [CRUISE]);
    na.race.interact();
    ti.race.interact();
    until('both at the line', () => said().phase === 'ready');
    step();
    expect(player(ti, na.room.seat ?? -1)?.role).toBe('rides');
    expect(na.ride.riding).toBe(true);
  });

  it('goes on without whoever is cut off, and leaves them on their bicycle where they are', async () => {
    const { windows, step, until, lineUp, wires } = await windowsOf(2);
    const [ti, na] = [at(windows, 0), at(windows, 1)];
    lineUp();
    until('two gates', () => ti.race.pedals.track.gates === 2, [CRUISE, CRUISE]);
    const { x, z } = ti.player.position;
    wires.breakAll();
    step([CRUISE, CRUISE]);
    for (const { race, ride } of [ti, na]) {
      expect(race.active).toBe(false);
      expect(race.pedals.steers).toBe('free');
      expect(ride.riding).toBe(true);
      expect(race.carries).toBeNull();
    }
    expect(Math.hypot(ti.player.position.x - x, ti.player.position.z - z)).toBeLessThan(0.5);
    // Both find back into the room by themselves, and a race can be called there again.
    for (let tries = 0; tries < 400 && ti.room.getSnapshot().phase !== 'together'; tries += 1)
      await new Promise((done) => setTimeout(done, 20));
    const { meeting } = BIKE_GROUND;
    ti.ride.dismount();
    ti.player.carry(new Vector3(meeting.x, 0, meeting.z), new Vector3(), 0);
    ti.race.interact();
    step();
    expect(ti.race.state?.phase).toBe('gather');
    expect(na.race.state?.players).toHaveLength(1);
  }, 30_000);

  it('has room for eight, and tells no more than that they are on the way', async () => {
    const { windows, step, lineUp, said } = await windowsOf(2);
    lineUp();
    expect(said().players.length).toBeLessThanOrEqual(BIKE_RULES.riders);
    expect(said().players.length).toBeGreaterThanOrEqual(BIKE_RULES.field);
    step();
    for (const { race } of windows) expect(race.board?.roster.length).toBe(said().players.length);
  });
});

describe('a race that nobody else joins', () => {
  it('belongs to the room while there is one', async () => {
    const { windows, step } = await windowsOf(1);
    const ti = at(windows, 0);
    step();
    ti.race.interact();
    step();
    expect(ti.race.state?.phase).toBe('gather');
    ti.room.leave();
    ti.step();
    expect(ti.race.state).toBeNull();
    // Alone again they ride alone.
    callRace(ti);
    expect(ti.race.state?.phase).toBe('ready');
  });
});
