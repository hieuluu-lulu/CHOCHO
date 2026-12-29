import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DAY_BEGINS } from '../../src/data/day';
import { FOLK_CONFIG } from '../../src/data/folk';
import { LION_HOURS } from '../../src/data/tet';
import type { Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { Folk } from '../../src/game/entities/Folk/Folk';
import { Footway } from '../../src/game/navigation/Footway';
import { FerryCrew, type FerryState } from '../../src/game/pastimes/FerryCrew';
import { Football } from '../../src/game/pastimes/football/Football';
import { passersOf } from '../../src/game/pastimes/group/PassingBody';
import { Walker } from '../../src/game/pastimes/group/Walker';
import { WalkPaths } from '../../src/game/pastimes/group/WalkPaths';
import { KidTeam } from '../../src/game/pastimes/hiding/KidTeam';
import { Mandarin } from '../../src/game/pastimes/mandarin/Mandarin';
import { RaidCrew } from '../../src/game/pastimes/raid/RaidCrew';
import { LionTroupe } from '../../src/game/pastimes/tet/LionTroupe';
import { PassingLion } from '../../src/game/pastimes/tet/PassingLion';
import { TugTeam } from '../../src/game/pastimes/tug/TugTeam';
import { School } from '../../src/game/school/School';
import type { Performer } from '../../src/game/pastimes/Pastime';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { Hush } from '../../src/game/systems/Hush';
import type { Passerby } from '../../src/game/systems/Passerby';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { SCHOOL_PLAN } from '../../src/game/world/countryside/schoolPlan';
import { TET_PLACES } from '../../src/game/world/neighborhood/buildTet';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { TetFolk } from '../../src/scenes/TetFolk';
import { floorOf } from '../../src/scenes/floorOf';
import { createRandom } from '../../src/utils/createRandom';
import { emptyVillage, HIT, rideAt } from './bellRide';
import { createNeighborhoodNav } from './neighborhoodMap';

const { world, nav } = createNeighborhoodNav();
const empty = emptyVillage();
const roads = createHomeRoads(world, nav.graph);
const floorAt = floorOf(world);
const { board, ferry, football, hiding, raid, tug } = NEIGHBORHOOD_PASTIMES;
if (!board || !ferry || !football || !hiding || !raid || !tug) throw new Error('Nothing to play');

type Step = (dt: number, rider: Visitor) => void;

/** Rides at all of them; says who was hit with the bell, and how many would be without it. */
function rideAtAll(people: readonly Passerby[], step: Step) {
  const folk = new FolkSystem(world, []);
  folk.join(people);
  const report = { reached: 0, silent: 0, hit: [] as string[], stuck: [] as string[] };
  people.forEach((person, index) => {
    if (person.ease === null || person.ease === 'rooted') return;
    const ride = rideAt(empty, folk, person, step);
    if (ride.ways === 0) return;
    report.reached += 1;
    if (ride.hits > 0) report.hit.push(`${String(index)} from ${String(ride.hits)} sides`);
    report.stuck.push(...ride.stuck.map((where) => `${String(index)}: ${where}`));
    if (rideAt(empty, folk, person, step, false, 4).hits > 0) report.silent += 1;
  });
  return report;
}

const DT = 1 / 60;
const FAR: Visitor = { x: 0, z: -400, facing: 0, speed: 0, riding: true };
const NONE_HIT = { hit: [], stuck: [] };
const never = (): boolean => false;

describe('the people of the story, when a bicycle rings', () => {
  const storyAt = (time: number, festive = false) => {
    const progress = new ProgressSystem();
    progress.mark('met-friends');
    if (festive) progress.mark('lantern-taken');
    progress.clock.restore({ day: 1, time });
    const [hush, doors] = [new Hush(), new DoorWatch()];
    const story = new StorySystem(progress, NEIGHBORHOOD_STORY, {}, hush, { world, roads, doors });
    const step: Step = (dt, { x, z }) => {
      progress.clock.step(dt);
      story.update(dt, { x, y: 0, z });
      doors.update(dt);
    };
    step(DT, FAR);
    return { story, step };
  };

  it('make way at their place, and go back to it', () => {
    const { story, step } = storyAt(100);
    const report = rideAtAll(story.passersby, step);
    expect(report).toMatchObject(NONE_HIT);
    expect(report.reached).toBeGreaterThan(4);
    // Whoever is behind a counter stays there: no wheel gets to them.
    story.villagers.forEach(({ placement }, index) => {
      expect(placement).toBe(NEIGHBORHOOD_STORY.villagers[index]);
    });
  });

  it('make way at the river as well, on the night of the lanterns', () => {
    const { story, step } = storyAt(700, true);
    const report = rideAtAll(story.passersby, step);
    expect(report).toMatchObject(NONE_HIT);
    expect(report.reached).toBeGreaterThan(5);
  });

  it('make way on their way home, and get there all the same', () => {
    const { story, step } = storyAt(DAY_BEGINS.evening);
    const walks = story.villagers.map(() => false);
    const hit: string[] = [];
    for (let time = 0; time < 120 && !walks.every(Boolean); time += 1) {
      for (let i = 0; i < 60; i += 1) step(DT, FAR);
      story.villagers.forEach((villager, index) => {
        const person = story.passersby[index];
        if (!person || !villager.walking || walks[index] === true) return;
        walks[index] = true;
        const folk = new FolkSystem(world, []);
        folk.join(story.passersby);
        const { hits, stuck } = rideAt(empty, folk, person, step);
        if (hits > 0 || stuck.length > 0) hit.push(`${villager.placement.id} ${String(hits)}`);
      });
    }
    expect(walks.filter(Boolean).length).toBeGreaterThan(4);
    expect(hit).toEqual([]);
    for (let i = 0; i < 90 / DT; i += 1) step(DT, FAR);
    expect(story.villagers.filter(({ walking }) => walking)).toEqual([]);
  });
});

describe('the children of the village, when a bicycle rings', () => {
  it.each([
    ['in a lesson, doing gymnastics', 60],
    ['in the break', 140],
    ['before they go home', 505],
  ])('make way in the yard of the school %s, and play on', (_, hour) => {
    const school = new School({
      ...{ plan: SCHOOL_PLAN, world, hush: new Hush(), ways: null },
      ...{ onStroke: () => undefined, onCheer: () => undefined },
    });
    const people = passersOf(school.everybody, {
      ...{ seed: 1, floorAt, gone: (index) => school.isAway(index) },
      ease: { lesson: 'settled', teach: 'settled', read: 'settled', rest: 'settled' },
    });
    // The hour stands still, so that nobody is called somewhere else meanwhile.
    const step: Step = (dt, { x, z }) => {
      school.step(dt, hour, { x, z });
    };
    const moods = (): string => school.pupils.map(({ mood }) => mood).join(' ');
    for (let i = 0; i < 20 / DT; i += 1) step(DT, FAR);
    const before = school.playing('rope').length;
    const report = rideAtAll(people, step);
    expect(report).toMatchObject(NONE_HIT);
    expect(report.reached).toBeGreaterThan(4);
    expect(report.silent).toBe(report.reached);
    for (let i = 0; i < 20 / DT; i += 1) step(DT, FAR);
    expect(moods()).not.toContain('idle');
    expect(school.playing('rope')).toHaveLength(before);
  });

  it('make way wherever they wait for a game, but do not let go of a rope', () => {
    const team = new TugTeam(tug, world);
    const tugging = passersOf<string>([...team.kids, team.drummer], {
      ...{ seed: 1, floorAt, gone: never },
      ease: { holding: 'rooted', toppled: 'rooted' },
    });
    const { bounds, meeting } = hiding;
    const kids = new KidTeam({
      ...{ place: hiding, onPuff: () => undefined, onToot: () => undefined },
      paths: () => new WalkPaths(world, bounds, meeting, 'hide'),
    });
    const crew = new RaidCrew({
      ...{ place: raid, world, random: createRandom(4) },
      ...{ ask: () => undefined, onAlarm: () => undefined },
    });
    const garden = passersOf<string>([...crew.kids, crew.granny], {
      ...{ seed: 1, floorAt, gone: never },
      ease: { dozing: null, waking: 'rooted', picking: 'settled' },
    });
    const market = passersOf(kids.kids, { seed: 1, floorAt, gone: never, ease: {} });
    const all = [...tugging, ...market, ...garden.slice(0, -1)];
    const report = rideAtAll(all, (dt) => {
      team.step(dt, null, 0);
      for (const walker of [...kids.kids, ...crew.kids]) walker.step(dt);
    });
    expect(report).toMatchObject({ ...NONE_HIT, reached: all.length, silent: all.length });
    // She sleeps through it.
    expect(garden.at(-1)?.ease).toBeNull();
    team.kids[0]?.stay('holding');
    expect(tugging[0]?.ease).toBe('rooted');
  });

  it('make way on the field, and get up from the board under the banyan', () => {
    const match = new Football(football, [], createRandom(3), () => undefined);
    const player = { position: new Vector3() } as unknown as Performer;
    const onField = rideAtAll(match.passersby(floorAt), (dt, { x, z }) => {
      player.position.set(x, 0, z);
      match.update(dt, player);
    });
    expect(onField).toMatchObject({ ...NONE_HIT, reached: 3 });
    const { keeper } = new Mandarin({
      ...{ place: board, random: createRandom(5), hush: new Hush(), ways: null },
      ...{ open: () => true, fellows: () => [], seat: () => null, emit: () => undefined },
    });
    const { x, z } = keeper.body;
    const sits = (dt: number): void => {
      keeper.attend(dt, 1, false);
    };
    const atBoard = rideAtAll([keeper.passer(floorAt)], sits);
    expect(atBoard).toMatchObject({ ...NONE_HIT, reached: 1, silent: 1 });
    for (let i = 0; i < 1 / DT; i += 1) sits(DT);
    expect([keeper.body.x, keeper.body.z, keeper.up, keeper.walks]).toEqual([x, z, 0, false]);
  });

  it('stop on their way home, and go on with it', () => {
    const walker = new Walker<never>(1, { x: 0.1, z: -12, yaw: Math.PI });
    const plain = new CollisionWorld([], { minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
    const folk = new FolkSystem(plain, []);
    const goal = { x: 0.1, z: 12, yaw: Math.PI };
    folk.join(passersOf([walker], { seed: 1, floorAt: () => 0, gone: never, ease: {} }));
    walker.go([goal], goal, 'idle', 1.5);
    let [closest, fastest] = [Infinity, 0];
    for (let z = 14; z > -14; z -= 5.6 * DT) {
      if (Math.abs(z - 8) < 0.05) folk.ring();
      walker.step(DT);
      folk.update(DT, { x: 0, z, facing: 0, speed: 5.6, riding: true });
      const { body } = walker;
      closest = Math.min(closest, body.awayFrom(0, z));
      const step = Math.hypot(body.x - body.previousX, body.z - body.previousZ);
      fastest = Math.max(fastest, step / DT);
    }
    expect(closest).toBeGreaterThan(0.75);
    expect(fastest).toBeLessThan(FOLK_CONFIG.bell.hurry + 0.01);
    for (let i = 0; i < 20 / DT && walker.mood !== 'idle'; i += 1) {
      walker.step(DT);
      folk.update(DT, FAR);
    }
    expect(walker.body.awayFrom(goal.x, goal.z)).toBeLessThan(0.1);
  });
});

describe('others in the road, when a bicycle rings', () => {
  const byDay: FerryState = {
    ...{ trip: 0, since: 60, crossing: false, leaving: false, heading: 0 },
  };
  const crewOf = () => {
    const crew = new FerryCrew(ferry, floorAt, (_, __, out) => out.set(-86, 0, 6));
    crew.settle(byDay);
    return crew;
  };

  it('has whoever waits for the ferry make way, but nobody who sits in it', () => {
    const crew = crewOf();
    const waiting = crew.passersby.filter(({ ease }) => ease === 'nimble');
    expect(waiting.length).toBeGreaterThan(2);
    expect(crew.home).toBe(true);
    const report = rideAtAll(waiting, (dt) => {
      crew.update(dt, byDay);
    });
    expect(report).toMatchObject(NONE_HIT);
    expect(report.reached).toBeGreaterThan(1);
    expect(crew.home).toBe(true);
    const seated = crew.passengers.filter(({ aboard }) => aboard);
    expect(seated.length).toBeGreaterThan(0);
    expect(seated.every(({ ease }) => ease === 'rooted')).toBe(true);
  });

  it('gets whoever is called aboard meanwhile back on their way before the boards', () => {
    const crew = crewOf();
    const state = { ...byDay, trip: 0, since: 60 };
    crew.settle({ ...state, trip: 1 });
    const person = crew.passengers.find(({ landed }) => landed);
    if (!person) throw new Error('Nobody waits');
    person.aside.leave(person, person.x + 1, person.z, 0);
    for (let i = 0; i < 0.6 / DT; i += 1) {
      person.makeRoom(DT, FAR);
      crew.update(DT, { ...state, trip: 1 });
    }
    expect(Math.hypot(person.aside.x, person.aside.z)).toBeCloseTo(1, 1);
    person.shift(0.4);
    expect(person.aside.asked).toBe(false);
    person.shift(0.8);
    expect(person.aside.active).toBe(false);
  });

  it('has those make way who see to pot, cakes and flowers before Tết', () => {
    const folk = new TetFolk(TET_PLACES, world, new Hush(), () => true);
    const report = rideAtAll(folk.passersby, (dt) => {
      folk.step(dt);
    });
    folk.dispose();
    expect(report).toMatchObject({ ...NONE_HIT, reached: 5, silent: 5 });
  });

  it('has the lion go aside in one piece, with everybody who goes along', () => {
    const { parade: route } = TET_PLACES;
    const troupe = new LionTroupe({ route, sees: never, onBeat: () => undefined });
    let hour = LION_HOURS[0] + 2;
    troupe.step(DT, hour);
    const people = [new PassingLion(troupe, floorAt, () => troupe.out)];
    const [lion] = people;
    if (!lion) throw new Error('No lion');
    let hind = Infinity;
    const report = rideAtAll(people, (dt, rider) => {
      hour += dt;
      troupe.step(dt, hour);
      if (rider.speed > 0 && lion.aside.asked)
        hind = Math.min(hind, Math.hypot(troupe.rear.x - rider.x, troupe.rear.z - rider.z));
    });
    expect(report).toMatchObject({ ...NONE_HIT, reached: 1 });
    expect(hind).toBeGreaterThan(HIT);
    troupe.treat({ x: lion.x + 1, z: lion.z });
    expect(lion.ease).toBe('rooted');
  });

  it('has whoever comes along with a pole on the shoulder make way, and go on', () => {
    const placement = { task: 'carry', hold: 'none', x: 0, z: 0, yaw: 0, seed: 4 } as const;
    const seller = new Folk(placement, createRandom(1), () => 0);
    const plain = new CollisionWorld([], { minX: -50, maxX: 50, minZ: -50, maxZ: 50 });
    const folk = new FolkSystem(plain, []);
    folk.join([seller]);
    seller.appear(0.1, -10, Math.PI);
    const line = new Footway([
      { x: 0.1, z: -10 },
      { x: 0.1, z: 10 },
    ]);
    const at = { x: 0, z: 0, yaw: 0 };
    let [walked, closest] = [0, Infinity];
    const step = (rider: Visitor): void => {
      if (!seller.aside.active) walked += 1.1 * DT;
      line.at(walked, at);
      seller.lead(at.x, at.z, at.yaw);
      seller.update(DT, rider);
      folk.update(DT, rider);
    };
    for (let z = 14; z > -14; z -= 5.6 * DT) {
      if (Math.abs(z - 6) < 0.05) folk.ring();
      step({ x: 0, z, facing: 0, speed: 5.6, riding: true });
      closest = Math.min(closest, Math.hypot(seller.x, seller.z - z));
    }
    expect(closest).toBeGreaterThan(0.75);
    for (let i = 0; i < 6 / DT; i += 1) step(FAR);
    expect([seller.aside.active, seller.x]).toEqual([false, 0.1]);
  });
});
