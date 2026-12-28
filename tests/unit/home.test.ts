import { InstancedMesh, Mesh, Points, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { DAY_BEGINS } from '../../src/data/day';
import { MISSIONS } from '../../src/data/missions';
import { DEFAULT_OUTFIT } from '../../src/data/outfits';
import { SLEEP_CONFIG, WARDROBE_CONFIG } from '../../src/data/pastimes';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { HomeView, type Sleeper } from '../../src/game/entities/Home/HomeView';
import { isInside, shareRoom, type HomePlaces } from '../../src/game/pastimes/HomePlaces';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { hasBed, Sleep, type Household } from '../../src/game/pastimes/Sleep';
import { Wardrobe } from '../../src/game/pastimes/Wardrobe';
import { DayClock } from '../../src/game/systems/DayClock';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { NightLights } from '../../src/game/world/night/NightLights';
import { NEIGHBORHOOD_HOME } from '../../src/game/world/neighborhood/home';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { createNeighborhoodNav, roam } from './neighborhoodMap';
import { Child, DT, STILL } from './trading';

const HOME: HomePlaces = {
  yard: { x: 0, z: 0 },
  nameBoards: [],
  neighbours: [],
  room: { minX: -6, maxX: 6, minZ: -1, maxZ: 3 },
  rooms: [
    { minX: -6, maxX: 4.5, minZ: -1, maxZ: 3 },
    { minX: 4.5, maxX: 6, minZ: -1, maxZ: 3 },
  ],
  floor: 0,
  bed: { x: 0, z: 1.4, yaw: Math.PI / 2, floor: 0.3, height: 0.5, out: { x: 0, z: 0, yaw: 0 } },
  mat: { x: 4, z: 1.4, yaw: Math.PI / 2, floor: 0.3, height: 0.1, out: { x: 4, z: 0, yaw: 0 } },
  wardrobe: { x: -3, z: 0 },
  shelf: { x: -5, z: 2, y: 0.3, yaw: 0 },
  hats: [0, 1, 2, 3].map((x) => ({ x, y: 1.7, z: 3, yaw: 0 })),
  furnishings: NEIGHBORHOOD_HOME.furnishings,
  garden: NEIGHBORHOOD_HOME.garden,
  puppy: NEIGHBORHOOD_HOME.puppy,
};

interface Room {
  seat: number | null;
  restless: boolean;
  keeps: boolean;
  rests: boolean;
  others: { seat: number; asleep: boolean }[];
}

/** Somebody beside the bed, at an hour of the day; `room` is who else there is. */
function atHome(time: number, room: Partial<Room> = {}) {
  const household: Room = {
    seat: null,
    restless: false,
    keeps: true,
    rests: false,
    others: [],
    ...room,
  };
  const clock = new DayClock();
  clock.restore({ day: 1, time });
  const events: PastimeEvent[] = [];
  const sleep = new Sleep(HOME, clock, household satisfies Household, (event) =>
    events.push(event),
  );
  const child = new Child();
  child.goTo(hasBed(household.seat) ? HOME.bed.out : HOME.mat.out);
  const wait = (seconds: number, steering = STILL): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) {
      clock.step(DT);
      sleep.update(DT, child, steering);
    }
  };
  return { household, clock, events, sleep, child, wait };
}

const LAIN = SLEEP_CONFIG.lieDown + SLEEP_CONFIG.doze + 0.1;
const NIGHT = DAY_BEGINS.night + 20;

describe('going to bed', () => {
  it('takes one from any hour of the night to the next morning', () => {
    const { clock, events, sleep, child, wait } = atHome(NIGHT);
    expect([sleep.distanceFrom(child.position, false), sleep.action]).toEqual([0, 'sleep']);
    sleep.interact(child);
    expect([sleep.active, sleep.asleep, sleep.carries, sleep.line]).toEqual([
      true,
      false,
      'lying',
      'down',
    ]);
    wait(SLEEP_CONFIG.lieDown + 0.1);
    expect([sleep.asleep, sleep.action, sleep.line]).toEqual([true, 'getUp', 'wait']);
    expect(child.position.y).toBeCloseTo(HOME.bed.floor + HOME.bed.height, 5);
    wait(SLEEP_CONFIG.doze);
    expect([sleep.action, sleep.line, clock.rushing]).toEqual([null, 'sleep', true]);
    // Whoever is fast asleep does not get up, whichever key they lean on.
    wait(1, { ...STILL, moveY: 1 });
    expect(sleep.active).toBe(true);
    wait(SLEEP_CONFIG.nightFlies);
    expect([sleep.active, clock.day, clock.part]).toEqual([false, 2, 'morning']);
    expect([child.position.x, child.position.y, child.position.z]).toEqual([0, 0, 0]);
    expect(events).toEqual(['lie', 'wake']);
  });

  it('is a nap by day, until the evening', () => {
    const { clock, sleep, child, wait } = atHome(DAY_BEGINS.noon);
    expect(sleep.action).toBe('nap');
    sleep.interact(child);
    wait(LAIN);
    expect(sleep.line).toBe('nap');
    wait(SLEEP_CONFIG.napFlies + 0.1);
    expect([sleep.active, clock.day, clock.part, sleep.action]).toEqual([
      false,
      1,
      'evening',
      'sleep',
    ]);
  });

  it('can be thought better of, and costs no time then', () => {
    const { clock, sleep, child, wait } = atHome(NIGHT);
    sleep.interact(child);
    wait(SLEEP_CONFIG.lieDown + 0.2);
    sleep.interact(child);
    expect([sleep.active, clock.rushing, clock.day]).toEqual([false, false, 1]);
    sleep.interact(child);
    wait(LAIN);
    // Put back at the gate in the middle of it: the hours go by as always.
    sleep.reset();
    expect([sleep.active, clock.rushing]).toEqual([false, false]);
  });

  it('is not for the saddle, nor for an evening on which the story goes on', () => {
    const { household, sleep, child } = atHome(NIGHT);
    expect(sleep.distanceFrom(child.position, true)).toBe(Infinity);
    household.restless = true;
    expect(sleep.distanceFrom(child.position, false)).toBe(Infinity);
    household.restless = false;
    expect(sleep.distanceFrom(child.position, false)).toBe(0);
    // Nor through the wall.
    child.goTo({ x: 0, z: -1.1 });
    expect(sleep.distanceFrom(child.position, false)).toBe(Infinity);
    // Nor from the next room, however close that is.
    household.seat = 2;
    child.goTo({ x: 4.4, z: 0 });
    expect(sleep.distanceFrom(child.position, false)).toBeLessThan(0.5);
    child.goTo({ x: 4.6, z: 0 });
    expect(sleep.distanceFrom(child.position, false)).toBe(Infinity);
  });
});

describe('going to bed among friends', () => {
  it('waits until everybody lies in bed, and lets one get up again until then', () => {
    const friend = { seat: 1, asleep: false };
    const { clock, sleep, child, wait } = atHome(NIGHT, { seat: 0, others: [friend] });
    sleep.interact(child);
    wait(20);
    expect([sleep.line, sleep.action, clock.day]).toEqual(['wait', 'getUp', 1]);
    friend.asleep = true;
    wait(SLEEP_CONFIG.nightFlies + 0.1);
    expect([sleep.active, clock.day]).toEqual([false, 2]);
  });

  it('leaves the hours to the window that keeps them, and gets up when it is morning there', () => {
    const room = { seat: 1, keeps: false, others: [{ seat: 0, asleep: true }] };
    const { clock, events, sleep, child, wait } = atHome(NIGHT, room);
    sleep.interact(child);
    wait(LAIN + 3);
    expect([sleep.line, clock.rushing, clock.day]).toEqual(['sleep', false, 1]);
    clock.follow(DT, 2);
    wait(DT);
    expect([sleep.active, clock.day]).toEqual([false, 2]);
    expect(events).toEqual(['lie', 'wake']);
  });

  it('is only a rest in xóm chung, where one day goes on for all of them', () => {
    const { clock, sleep, child, wait } = atHome(NIGHT, { keeps: false, rests: true });
    sleep.interact(child);
    wait(LAIN + 3);
    expect([sleep.line, sleep.action, clock.rushing]).toEqual(['rest', 'getUp', false]);
    sleep.interact(child);
    wait(0.5);
    expect([sleep.active, clock.day]).toEqual([false, 1]);
  });

  it('has a place for each of four: two on the bed, side by side, and two on the mat', () => {
    const spots = [0, 1, 2, 3].map((seat) => {
      const { sleep, child, wait } = atHome(NIGHT, { seat, others: [{ seat: 9, asleep: false }] });
      sleep.interact(child);
      wait(SLEEP_CONFIG.lieDown + 0.1);
      expect(sleep.asleep, String(seat)).toBe(true);
      return child.position.clone();
    });
    for (const [index, spot] of spots.entries())
      for (const other of spots.slice(index + 1))
        expect(spot.distanceTo(other)).toBeGreaterThan(SLEEP_CONFIG.abreast * 1.9);
    expect(spots.map(({ y }) => y > 0.6)).toEqual([true, true, false, false]);
  });
});

describe('the wardrobe', () => {
  it('has nothing else in it at first, and then each outfit that was earned, in turn', () => {
    const progress = new ProgressSystem();
    const events: PastimeEvent[] = [];
    const wardrobe = new Wardrobe(HOME, progress, (event) => events.push(event));
    const child = new Child();
    child.goTo(HOME.wardrobe);
    expect([wardrobe.distanceFrom(child.position, false), wardrobe.action]).toEqual([0, 'dress']);
    expect(wardrobe.distanceFrom(child.position, true)).toBe(Infinity);
    wardrobe.interact(child);
    expect([wardrobe.line, progress.outfit, events]).toEqual(['only', 'football', []]);

    for (const id of KEEPSAKE_IDS) progress.collect(id);
    const { closet } = progress;
    expect(closet.length).toBeGreaterThan(1);
    const worn = closet.map(() => {
      wardrobe.interact(child);
      expect([wardrobe.line, wardrobe.count, wardrobe.total]).toEqual([
        progress.outfit,
        closet.indexOf(progress.outfit) + 1,
        closet.length,
      ]);
      return progress.outfit;
    });
    // Once round, and one has on again what one came in.
    expect(worn).toEqual([...closet.slice(1), closet[0]]);
    expect(events).toEqual(closet.map(() => 'dress'));
    expect(wardrobe.attended).toBe(true);
    wardrobe.update(WARDROBE_CONFIG.told + 0.1);
    expect(wardrobe.attended).toBe(false);
  });
});

describe('the home in the village', () => {
  const { world } = createNeighborhoodNav();
  const { radius, height, stepHeight } = PLAYER_CONFIG;
  // Xóm Quẹo as far as the player's gate, their yard, and through the door into the house.
  const land = roam(world, stepHeight, { minX: -18, maxX: 3, minZ: -20, maxZ: 6 });
  const { bed, mat, wardrobe } = NEIGHBORHOOD_HOME;
  const mother = NEIGHBORHOOD_STORY.villagers.find(({ id }) => id === 'mother');

  it('has free ground wherever one gets up, or changes, and a way there', () => {
    for (const [name, { x, z }] of Object.entries({
      bed: bed.out,
      mat: mat.out,
      wardrobe,
    })) {
      const y = world.groundHeight(x, z, radius, 0.5);
      expect(world.isCircleFree(x, z, radius, y + 0.1, y + height), name).toBe(true);
      // On foot from the gate of the village, up the step of the veranda and in at the door.
      expect(isInside(NEIGHBORHOOD_HOME, { x, y, z }), name).toBe(true);
      expect(land.reaches(x, z, y), name).toBe(true);
    }
  });

  it('has the mother in the room, out of the way of whoever goes to bed', () => {
    if (!mother) throw new Error('She is not at home');
    const { x: atX, y: floor = 0, z: atZ } = mother;
    expect(isInside(NEIGHBORHOOD_HOME, { x: atX, y: floor, z: atZ })).toBe(true);
    // She is in the parlour, and the player sleeps in the bedroom.
    expect(shareRoom(NEIGHBORHOOD_HOME, mother, bed)).toBe(false);
    for (const { x, z } of [bed.out, wardrobe])
      expect(Math.hypot(mother.x - x, mother.z - z)).toBeGreaterThan(1.2);
  });

  it('shows what was found on the shelf, and the net, hat and sandals of whoever sleeps', () => {
    const view = new HomeView(NEIGHBORHOOD_HOME);
    const drawn = (): number => {
      let count = 0;
      view.object.traverseVisible((object: Object3D) => {
        if (object instanceof Mesh)
          count += (object as Mesh).geometry.getAttribute('position').count;
      });
      return count;
    };
    view.stock(() => false);
    view.update(DT, []);
    const empty = drawn();
    view.stock((id) => id === KEEPSAKE_IDS[0]);
    view.update(DT, []);
    const one = drawn();
    expect(one).toBeGreaterThan(empty);
    view.stock(() => true);
    view.update(DT, []);
    const full = drawn();
    expect(full).toBeGreaterThan(one);
    const barefoot: Sleeper = { seat: 0, sandals: 1, outfit: DEFAULT_OUTFIT };
    view.update(1, [barefoot]);
    const net = drawn();
    expect(net).toBeGreaterThan(full);
    // A pair stands by the bed, but nobody puts a single one there.
    view.update(1, [{ ...barefoot, sandals: 2 }]);
    const pair = drawn();
    expect(pair).toBeGreaterThan(net);
    view.update(1, [
      { ...barefoot, sandals: 2 },
      { seat: 2, sandals: 2, outfit: DEFAULT_OUTFIT },
    ]);
    expect(drawn()).toBeGreaterThan(pair);
    // Up again: hats and sandals are back on, and the net is drawn up.
    view.update(1, []);
    expect(drawn()).toBe(full);
    view.dispose();
  });

  it('has a mission of Part Two wait for the morning', () => {
    const waiting = MISSIONS.filter((mission) => 'awaits' in mission);
    expect(waiting.map(({ id }) => id)).toEqual(['story-photo']);
  });
});

describe('the lamps of the village', () => {
  const kinds = ['pane', 'pool', 'glow'] as const;
  const spots = kinds.map((kind, x) => ({
    kind,
    x,
    y: 0,
    z: 0,
    yaw: 0,
    width: 1,
    height: 1,
    radius: 1,
  }));

  it('are out by day, lit at night, and drawn in three', () => {
    const lights = new NightLights(spots);
    expect(lights.object.children).toHaveLength(3);
    expect(lights.object.children.filter((child) => child instanceof InstancedMesh)).toHaveLength(
      2,
    );
    expect(lights.object.children.some((child) => child instanceof Points)).toBe(true);
    lights.setDusk(0);
    expect(lights.object.visible).toBe(false);
    lights.setDusk(2);
    expect(lights.object.visible).toBe(true);
  });
});
