// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { courseOf, gatesOf, pointOn, type CourseId } from '../../shared/bikeCourses';
import { BIKE_GROUND as ground } from '../../src/game/world/neighborhood/bikeGround';
import { playAlone, type Alone } from './playAlone';
import { twoWindows } from './twoWindows';

const PRESS = { interactPressed: true };
const { meeting, arch } = ground;
const MISSION = 'bike-race';
const point = { x: 0, z: 0, yaw: 0 };

/** What somebody presses who follows the course, looking a little ahead. */
const along = (
  { read, towards }: Pick<Alone, 'read' | 'towards'>,
  course: CourseId = 'fields',
): object => {
  pointOn(courseOf(course), read('bikes.gone') + 4.5, 0, point);
  return towards(point.x, point.z);
};

describe('đua xe đạp in the village', () => {
  it('goes from the board to the podium: with those of the village, and a mission that is paid once', () => {
    const game = playAlone({ x: meeting.x, z: meeting.z });
    const { progress, run, ask, read, hud, until } = game;
    const missing = (): unknown[] =>
      ['chu-bay', 'ti', 'na'].map((speaker) => hud().prompt?.action !== speaker);
    run(0.5);
    expect(hud().prompt?.action).toBe('callBikes');
    expect(hud().game).toBeNull();
    const before = progress.score;
    run(1 / 60, PRESS);
    run(0.2);
    expect(hud().game).toMatchObject({ phase: 'gather', bikes: { course: 'fields' } });
    expect(hud().prompt?.action).toBe('startBikes');
    run(1 / 60, PRESS);
    until('up to the line', () => ask('bikes.phase') === 'ready', 4);
    until('in the saddle', () => ask('riding') === true, 1);
    until('off', () => ask('bikes.phase') === 'race', 12);
    expect(ask('bikes.riders')).toBe('races races races races');
    // Whoever looks on is there, and the one with the flag.
    expect(read('bikes.fans')).toBeGreaterThan(3);
    expect(missing()).toEqual([true, true, true]);
    for (
      let steps = 0;
      ask('bikes.phase') === 'race' && ask('bikes.role') === 'rides';
      steps += 1
    ) {
      if (steps > 130 * 60) throw new Error(`Never home: ${String(read('bikes.gone'))}`);
      run(1 / 60, along(game));
      // No dog bites whoever races, and nobody jumps off by accident.
      expect(ask('riding')).toBe(true);
    }
    expect(read('bikes.gate')).toBe(gatesOf(courseOf('fields')));
    until('honoured', () => ask('bikes.phase') === 'podium', 60);
    run(0.5);
    expect(ask('riding')).toBe(false);
    expect(Math.hypot(read('x') - ground.podium.x, read('z') - ground.podium.z)).toBeLessThan(4.5);
    expect(progress.isDone(MISSION)).toBe(true);
    const paid = progress.score - before;
    expect(paid).toBeGreaterThanOrEqual(40);
    expect(progress.laps.bestOf('fields')).toBeGreaterThan(4000);
    // A second race is ridden for the fun of it.
    until('who rides next', () => ask('bikes.phase') === 'gather', 14);
    run(1, {});
    run(1 / 60, { throwPressed: true });
    until('nobody', () => ask('bikes.phase') === '', 2);
    until('they go home', () => !String(ask('bikes.riders')).includes('races'), 5);
    expect(progress.score - before).toBe(paid);
    game.scene.dispose();
  }, 120_000);

  it('stands in nobody’s way: the road runs on below the arch, and to the board', () => {
    const walker = playAlone({ x: arch.x + 4, z: 4.3 });
    const { read, until, towards } = walker;
    [4.3, 6, 7.7].forEach((z, index) => {
      const goal = arch.x + (index % 2 === 0 ? -4 : 4);
      const label = `at ${String(z)}`;
      until(`level ${label}`, () => Math.abs(read('z') - z) < 0.1, 3, towards(read('x'), z));
      let aside = 0;
      const through = (): boolean => {
        aside = Math.max(aside, Math.abs(read('z') - z));
        return Math.abs(read('x') - goal) < 0.4;
      };
      until(`through ${label}`, through, 5, towards(goal, z));
      // Straight on, not around a post.
      expect(aside, label).toBeLessThan(0.3);
    });
    const called = (): boolean => walker.hud().prompt?.action === 'callBikes';
    until('off the road', () => read('x') > arch.x + 1.2, 8, towards(arch.x + 2, 6));
    until('at the board', called, 8, towards(meeting.x, meeting.z + 0.4));
    expect(walker.ask('bikes.riders')).not.toContain('races');
    walker.scene.dispose();
  }, 60_000);

  it('is called off when a thunderstorm drives everybody under a roof, and not to be had in it', () => {
    const game = playAlone({ x: meeting.x, z: meeting.z });
    // It comes up as soon as nothing else is going on; the first clouds stop nobody yet.
    for (let tries = 0; !game.scene.bring('shower'); tries += 1) {
      if (tries > 60) throw new Error('There was never room for a storm');
      game.run(0.5);
    }
    game.run(1 / 60, PRESS);
    game.run(0.2);
    expect(game.ask('bikes.phase')).toBe('gather');
    game.until('called off', () => game.ask('bikes.phase') === '', 20);
    game.run(0.1);
    expect(game.hud().pastime?.line).toBe('called-off');
    game.run(3);
    expect(game.ask('riding')).toBe(false);
    expect(game.hud().prompt?.action).not.toBe('callBikes');
    game.run(1 / 60, PRESS);
    game.run(0.2);
    expect(game.ask('bikes.phase')).toBe('');
    game.scene.dispose();
  }, 120_000);
});

describe('đua xe đạp in a room', () => {
  it('has both at the line in both windows, and shows each how the other rides', async () => {
    const { ti, na, run, until, dispose } = await twoWindows({
      spawn: { x: meeting.x, y: 0, z: meeting.z, yaw: 0 },
    });
    const ask = ({ scene }: typeof ti, name: string): unknown => scene.debugInfo()[name];
    run(0.5);
    run(1 / 60, PRESS);
    until('Na hears of it', () => na.hud().prompt?.action === 'joinBikes', 3);
    run(1 / 60, {}, PRESS);
    until('both ride', () => [ti, na].every((one) => ask(one, 'bikes.phase') === 'race'), 30);
    // Na of the village rides as well: friends go by their place in the room.
    expect(ti.hud().game?.roster.find(({ who }) => who === na.room.seat)?.name).toBe('Na');
    until(
      'the first gate',
      () => ti.read('bikes.gate') > 0 && na.read('bikes.gate') > 0,
      15,
      () => along(ti),
      () => along(na),
    );
    // Whoever is seen next to one in one window rides there in the other as well.
    const roster = (one: typeof ti) => one.hud().game?.bikes?.order ?? [];
    run(
      1,
      () => along(ti),
      () => along(na),
    );
    expect([...roster(ti)].sort()).toEqual([...roster(na)].sort());
    const told = ti.room.friends[0]?.track.motion;
    expect(Math.hypot((told?.x ?? 0) - na.read('x'), (told?.z ?? 0) - na.read('z'))).toBeLessThan(
      2,
    );
    // One of them leaves the room in the middle of it: the other rides on.
    ti.room.leave();
    run(0.5, {}, () => along(na));
    expect(ask(ti, 'bikes.phase')).toBe('');
    expect(ask(na, 'bikes.phase')).toBe('race');
    expect(ask(na, 'bikes.role')).toBe('rides');
    dispose();
  }, 120_000);
});
