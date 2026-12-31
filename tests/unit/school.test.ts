import { describe, expect, it } from 'vitest';
import { DAY_LENGTH } from '../../src/data/day';
import { LESSON_STAGES, SCHOOL, SCHOOL_BELLS, schoolTime } from '../../src/data/school';
import type { Spot } from '../../src/game/navigation/Spot';
import { ChaseGame } from '../../src/game/school/ChaseGame';
import { Classwork } from '../../src/game/school/Classwork';
import { Hopscotch } from '../../src/game/school/Hopscotch';
import { jumpOver, ropeAngle, ropeTurns } from '../../src/game/school/recessClocks';
import { Roster, type PupilMood } from '../../src/game/school/roster';
import { School } from '../../src/game/school/School';
import { pupilLook } from '../../src/game/entities/School/schoolLooks';
import { CLASS_SEATS } from '../../src/game/world/kit/classroomLayout';
import { Shuttle } from '../../src/game/school/Shuttle';
import { Kid } from '../../src/game/pastimes/football/Kid';
import { Walker } from '../../src/game/pastimes/group/Walker';
import { isCovered } from '../../src/game/navigation/Shelters';
import { Hush } from '../../src/game/systems/Hush';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { SCHOOL_PLAN as PLAN } from '../../src/game/world/countryside/schoolPlan';
import { createRandom } from '../../src/utils/createRandom';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 60;
const PUPILS = SCHOOL.pupils.map((_, index) => index);
const { room, yard, gate } = PLAN;
const bellOfRecess = 135;
const area = createNeighborhood(createFakeAssets());

const inRoom = ({ x, z }: Spot): boolean =>
  x > room.within.minX && x < room.within.maxX && z > room.within.minZ && z < room.within.maxZ;

/** The school with somebody who stands in its yard and looks at all of it, or far from it. */
function schoolAt(hour: number, { watched = true, x = 132, z = -4 } = {}) {
  const hush = new Hush();
  const player = { x, z };
  const strokes: number[] = [];
  const cheers: number[] = [];
  const clock = { hour };
  const school = new School({
    plan: PLAN,
    world: area.world,
    hush,
    ways: area.homeward && { roads: area.homeward.roads, doors: { open: () => undefined } },
    onStroke: () => strokes.push(clock.hour),
    onCheer: () => cheers.push(clock.hour),
  });
  // From down the road the camera sees the yard, the gate and both ways that lead to it.
  const look = (): void => {
    hush.look(watched ? 131 : -400, watched ? 26 : 400, 0, -1);
  };
  look();
  hush.blind = true;
  school.step(DT, clock.hour, player);
  hush.blind = false;
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) {
      clock.hour = (clock.hour + DT) % DAY_LENGTH;
      school.step(DT, clock.hour, player);
      each();
    }
  };
  const moods = (): string[] => school.pupils.map(({ mood }) => mood);
  const present = (): number => PUPILS.filter((index) => !school.isAway(index)).length;
  return { school, player, hush, strokes, cheers, clock, run, moods, present };
}

describe('the timetable', () => {
  it('goes round with the day, and has a break after every lesson', () => {
    const at = (time: number) => schoolTime(time, DAY_LENGTH);
    expect([at(0).part, at(30).part, at(140).part, at(500).part, at(800).part]).toEqual([
      ...['gather', 'lesson', 'recess', 'out', 'closed'],
    ]);
    // From the end of the night into the morning.
    expect(at(1036)).toMatchObject({ part: 'gather', since: 0, left: DAY_LENGTH - 1036 + 30 });
    expect(at(10)).toMatchObject({ since: DAY_LENGTH - 1036 + 10, left: 20 });
    SCHOOL_BELLS.forEach(({ part }, index) => {
      if (part === 'lesson') expect(SCHOOL_BELLS[index + 1]?.part).toMatch(/recess|out/);
    });
  });

  it('gives everybody something else to play in every break, and a turn at gymnastics', () => {
    const roster = new Roster(PLAN);
    const breaks = SCHOOL_BELLS.flatMap(({ part }, bell) => (part === 'lesson' ? [] : [bell]));
    for (const bell of breaks) {
      const places = PUPILS.map((who) => roster.play(who, bell));
      const names = new Set(places.map(({ mood, role }) => `${mood}${String(role)}`));
      expect(names.size).toBe(PUPILS.length);
    }
    const drilled = SCHOOL_BELLS.filter(({ part }) => part === 'lesson').flatMap(({ at }) =>
      PUPILS.filter((who) => roster.at(who, schoolTime(at + 40, DAY_LENGTH)).mood === 'drill'),
    );
    expect(drilled).toHaveLength(SCHOOL.drill.count * 3);
    expect(new Set(drilled).size).toBe(drilled.length);
  });
});

describe('a day at the village school', () => {
  it('sits in class, and is let out by the drum: on foot, through the door, one by one', () => {
    const { school, run, moods, strokes, cheers } = schoolAt(bellOfRecess - 12);
    expect(moods().filter((mood) => mood === 'lesson')).toHaveLength(
      PUPILS.length - SCHOOL.drill.count,
    );
    expect(school.attentive).toBe(true);
    let before = school.everybody.map(({ body: { x, z } }) => ({ x, z }));
    const doors: number[] = [];
    let joy = 0;
    run(42, () => {
      if (school.joy < Infinity) joy += DT;
      school.everybody.forEach(({ body }, index) => {
        const from = before[index] ?? body;
        expect(Math.hypot(body.x - from.x, body.z - from.z)).toBeLessThan(0.09);
        // Between the class and the yard there is the door, and nothing else.
        if (inRoom(from) !== inRoom(body)) doors.push(body.x);
      });
      before = school.everybody.map(({ body: { x, z } }) => ({ x, z }));
    });
    expect(strokes).toHaveLength(SCHOOL.drum.strokes);
    expect(Math.abs((strokes[0] ?? 0) - bellOfRecess)).toBeLessThan(0.1);
    expect([cheers.length, Math.round(joy * 10) / 10]).toEqual([1, SCHOOL.joy]);
    expect(doors.length).toBeGreaterThanOrEqual(PUPILS.length - SCHOOL.drill.count);
    for (const x of doors) expect(Math.abs(x - room.entry.x)).toBeLessThan(0.45);
    // By now they all play, and she looks on.
    expect(moods().filter((mood) => mood === 'running').length).toBeLessThanOrEqual(1);
    expect(school.playing('rope')).toHaveLength(4);
    expect([school.teacher.mood, school.keeper.walker.mood]).toEqual(['watch', 'rest']);
    expect(school.attentive).toBe(false);
  });

  it('goes back to class at the next drum, and everybody to their own seat', () => {
    const { school, run, moods } = schoolAt(200 - 8);
    expect(school.playing('marbles')).toHaveLength(2);
    run(60);
    expect(new Set(moods())).toEqual(new Set(['lesson', 'drill']));
    for (const { who, body } of school.seated) {
      const seat = room.seats[who];
      expect(Math.hypot(body.x - (seat?.x ?? 0), body.z - (seat?.z ?? 0))).toBeLessThan(0.07);
    }
    expect(school.teacher.mood).toBe('teach');
  });

  it('has the satchels on their backs on the way, and under the desks in between', () => {
    const { school, run } = schoolAt(60);
    expect(PUPILS.some((who) => school.isPacked(who))).toBe(false);
    const evening = schoolAt(465 + 40);
    expect(PUPILS.every((who) => evening.school.isPacked(who))).toBe(true);
    run(1);
    expect(PUPILS.some((who) => school.isPacked(who))).toBe(false);
  });

  it('walks home in the afternoon, and nobody vanishes from the yard', () => {
    const { school, run, present, clock } = schoolAt(540);
    let gone = 0;
    run(105, () => {
      const now = school.everybody.filter((_, index) => school.isAway(index)).length;
      if (now > gone) {
        gone = now;
        for (const { body } of school.everybody.filter((_, index) => school.isAway(index)))
          expect(body.z > gate.z || body.x < yard.minX || body.x > yard.maxX).toBe(true);
      }
    });
    expect(present()).toBeLessThan(PUPILS.length);
    // Whoever is still on the road is not in the yard any more.
    run(60);
    expect(clock.hour).toBeGreaterThan(700);
    school.everybody.forEach(({ body }, index) => {
      const inYard = body.z < gate.z && body.x > yard.minX && body.x < yard.maxX;
      expect(school.isAway(index) || !inYard, String(index)).toBe(true);
    });
  });

  it('is empty at night, and comes along the road in the morning', () => {
    const { school, run, present, hush } = schoolAt(1000);
    expect(present()).toBe(0);
    // Whoever stands in the yard looks at the gate, and not down the road.
    hush.look(131, -14, 0, 1);
    const from: Spot[] = [];
    const here = new Set<number>();
    const stuck = new Set<string>();
    run(105, () => {
      for (const { who, body, mood } of school.pupils) {
        if (school.isAway(who)) continue;
        if (!here.has(who)) from.push({ x: body.x, z: body.z });
        here.add(who);
        // Whoever reads sits down on something solid.
        const [seat] = PLAN.games.bench.places;
        if (mood !== 'running' || body.awayFrom(seat?.x ?? 0, seat?.z ?? 0) < 1.4) continue;
        if (!area.world.isCircleFree(body.x, body.z, 0.12, 0.4, 0.9))
          stuck.add(`${body.x.toFixed(1)} ${body.z.toFixed(1)}`);
      }
    });
    expect(present()).toBe(PUPILS.length);
    for (const spot of from) expect(hush.sees(spot.x, spot.z)).toBe(false);
    expect(from.filter(({ x }) => Math.abs(x - gate.x) > 60).length).toBeGreaterThan(3);
    expect([...stuck]).toEqual([]);
    // In time for the first drum.
    expect(PUPILS.filter((who) => school.pupils[who]?.mood !== 'running').length).toBeGreaterThan(
      PUPILS.length - 3,
    );
  });
});

describe('nine strokes at the wrong time', () => {
  it('let a class out in the middle of a lesson, until it is called back', () => {
    const { school, run, cheers, moods } = schoolAt(240);
    run(1);
    expect(school.drummed()).toBe('out');
    // Once is enough, for as long as it lasts.
    expect([school.drummed(), cheers.length]).toEqual([null, 1]);
    run(12);
    expect(school.seated).toHaveLength(0);
    expect(school.teacher.mood).toMatch(/running|scold/);
    run(SCHOOL.prank.out - 12.5);
    expect(school.teacher.mood).toBe('scold');
    run(25);
    expect([school.teacher.mood, new Set(moods())]).toEqual([
      'teach',
      new Set(['lesson', 'drill']),
    ]);
  });

  it('end a break early', () => {
    const { school, run, cheers } = schoolAt(150);
    run(1);
    expect(school.drummed()).toBe('in');
    run(22);
    expect(school.seated.length).toBeGreaterThan(12);
    expect([school.teacher.mood, cheers.length]).toEqual(['teach', 0]);
  });

  it('change nothing before anybody is there, nor so shortly before the hour that they are right', () => {
    expect(schoolAt(1000).school.drummed()).toBeNull();
    expect(schoolAt(500).school.drummed()).toBeNull();
    expect(schoolAt(bellOfRecess - 3).school.drummed()).toBeNull();
  });

  it('are left to whoever stands at the drum: the keeper goes back to his stool', () => {
    const { school, run, strokes, player } = schoolAt(bellOfRecess - 8);
    run(6);
    expect(school.keeper.walker.mood).toBe('beat');
    const { drum } = PLAN.keeper;
    [player.x, player.z] = [drum.x + 0.4, drum.z];
    run(8);
    expect([strokes.length, school.keeper.walker.mood]).toEqual([0, 'rest']);
    // He is wrong about nothing: the break has begun all the same.
    expect(school.part).toBe('recess');
  });
});

describe('a visitor', () => {
  it('is stood up for, once, and the lesson goes on after that', () => {
    const { school, run, player } = schoolAt(230);
    run(1);
    expect(school.classwork.greeting).toBe(Infinity);
    [player.x, player.z] = [room.entry.x, room.entry.z];
    run(0.5);
    expect(school.classwork.greeting).toBeCloseTo(0.5, 1);
    expect(school.attentive).toBe(false);
    const { what } = school.classwork.stage;
    run(SCHOOL.greet.lasts);
    expect([school.classwork.greeting, school.attentive]).toEqual([Infinity, true]);
    // Out onto the veranda and in again: they have only just greeted.
    [player.x, player.z] = [room.porch.x, room.porch.z];
    run(2);
    [player.x, player.z] = [room.entry.x, room.entry.z];
    run(0.5);
    expect(school.classwork.greeting).toBe(Infinity);
    expect(LESSON_STAGES.map(([stage]) => stage)).toContain(what);
  });

  it('is waved back at by those who are near and have a hand free', () => {
    const { school, run } = schoolAt(170);
    run(1);
    const [reader] = PLAN.games.bench.places;
    school.hail(reader?.x ?? 0, (reader?.z ?? 0) + 2);
    run(0.8);
    const wave = (mood: PupilMood): number[] =>
      school.playing(mood).map(({ who }) => school.waveOf(who));
    for (const share of wave('read')) expect(share).toBeGreaterThan(0.5);
    // Whoever turns the rope lets nothing go of it.
    expect(wave('rope')).toEqual([0, 0, 0, 0]);
    run(3);
    expect(wave('read')).toEqual([0, 0]);
  });
});

describe('a round of what a class does', () => {
  it('writes, reads, puts up its hands, answers and claps, and asks somebody else next', () => {
    const work = new Classwork();
    const seen: string[] = [];
    const asked = new Set<number>();
    for (let time = 0; time < 80; time += DT) {
      const { what, left } = work.stage;
      if (seen.at(-1) !== what) seen.push(what);
      expect(left).toBeGreaterThan(0);
      asked.add(work.asked(11));
      work.step(DT, false);
    }
    expect(seen.slice(0, 6)).toEqual(['write', 'read', 'ask', 'answer', 'clap', 'write']);
    expect(asked.size).toBeGreaterThanOrEqual(3);
    expect(work.asked(0)).toBe(-1);
  });
});

describe('what they wear', () => {
  it('is their own, as in any summer: no uniform, and nobody dressed like the child beside them', () => {
    const looks = SCHOOL.pupils.map(pupilLook);
    const tops = looks.map(({ colors }) => colors.top);
    expect(new Set(tops).size).toBeGreaterThan(8);
    CLASS_SEATS.slice(0, looks.length).forEach((seat, who) => {
      CLASS_SEATS.slice(0, looks.length).forEach((other, neighbour) => {
        const near = Math.hypot(seat.x - other.x, seat.z - other.z) < 1.3;
        if (near && neighbour !== who) expect(tops[who]).not.toBe(tops[neighbour]);
      });
    });
    // And nobody looks cross.
    for (const { face } of looks) expect(['thin', 'raised']).toContain(face.brows);
  });
});

describe('what they play', () => {
  it('jumps over the rope just when it is at their feet', () => {
    for (let clock = 0; clock < 5; clock += 0.01) {
      const angle = ropeAngle(clock);
      const low = Math.abs(angle - Math.PI) < 0.35;
      if (low) expect(jumpOver(clock)).toBeGreaterThan(0.7);
      if (Math.abs(angle - Math.PI) > 1.9) expect(jumpOver(clock)).toBe(0);
    }
    expect(ropeTurns(5) - ropeTurns(0)).toBe(4);
  });

  it('hops up and back over the squares, one after the other, and only if all are there', () => {
    const { hopscotch } = PLAN.games;
    const line = hopscotch.line.map((stand, who) => {
      const walker = new Walker<PupilMood>(who, stand);
      walker.put(stand, 'hop');
      return walker;
    });
    const game = new Hopscotch<PupilMood>(hopscotch, 'hop');
    const run = (seconds: number, members = line): number[] => {
      const hoppers: number[] = [];
      for (let time = 0; time < seconds; time += DT) {
        for (const walker of line) walker.step(DT);
        game.step(DT, members);
        if (game.hopper !== null && hoppers.at(-1) !== game.hopper) hoppers.push(game.hopper);
      }
      return hoppers;
    };
    expect(run(5, line.slice(0, 2))).toEqual([]);
    expect(run(20)).toEqual([0, 1, 2]);
    // Never off the squares by more than the run-up.
    for (const { body } of line) expect(Math.abs(body.x - hopscotch.start.x)).toBeLessThan(1.6);
  });

  it('keeps the shuttlecock in the air, drops it now and then, and picks it up', () => {
    const ring = PLAN.games.shuttle;
    const shuttle = new Shuttle(ring, createRandom(4));
    let [kicks, falls, highest] = [0, 0, 0];
    let [was, lay] = [false, false];
    for (let time = 0; time < 60; time += DT) {
      shuttle.step(DT);
      if (shuttle.justKicked && !was) kicks += 1;
      if (shuttle.fallen && !lay) falls += 1;
      [was, lay] = [shuttle.justKicked, shuttle.fallen];
      highest = Math.max(highest, shuttle.position.y);
      expect(shuttle.position.y).toBeGreaterThan(0);
    }
    expect(kicks).toBeGreaterThan(30);
    expect(falls).toBeGreaterThanOrEqual(2);
    expect(highest).toBeGreaterThan(1.5);
  });

  it('takes turns at being it, and stays in its corner of the yard', () => {
    const { chase } = PLAN.games;
    const [one, other] = [new Kid(chase.x, chase.z - 2, 0), new Kid(chase.x, chase.z + 2, 0)];
    const game = new ChaseGame(chase);
    const turns: number[] = [];
    for (let time = 0; time < 60; time += DT) {
      game.step(DT, one, other);
      if (turns.at(-1) !== game.it) turns.push(game.it);
      for (const kid of [one, other])
        expect(kid.awayFrom(chase.x, chase.z)).toBeLessThan(chase.radius + 1);
    }
    expect(turns.length).toBeGreaterThan(3);
  });
});

describe('a storm over the school', () => {
  it('has the keeper wait on the porch, and sit by his drum again afterwards', () => {
    const { school, run, hush } = schoolAt(200);
    const { walker } = school.keeper;
    const { porch, stool } = PLAN.keeper;
    const off = ({ x, z }: { x: number; z: number }): number => walker.body.awayFrom(x, z);
    hush.storm = true;
    run(9);
    expect([walker.mood, off(porch) < 0.1]).toEqual(['shelter', true]);
    expect(isCovered(area.world, walker.body.x, walker.body.z)).toBe(true);
    // Whatever the hour, he does not go out to the drum.
    run(50, () => {
      expect(walker.mood).toBe('shelter');
    });
    hush.storm = false;
    run(9);
    expect([walker.mood, off(stool) < 0.1]).toEqual(['rest', true]);
  });
});
