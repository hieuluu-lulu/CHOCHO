// @vitest-environment jsdom
import type { Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAY_BEGINS } from '../../src/data/day';
import { LESSON_IDS } from '../../src/data/missions';
import type { Bounds } from '../../src/game/physics/CollisionWorld';
import { HOME_PLANS } from '../../src/game/world/neighborhood/homePlans';
import { reportWith } from './fakeRoom';
import { DT, together, type Guest } from './roomPlay';

vi.setConfig({ testTimeout: 180_000 });

const open: (() => void)[] = [];
afterEach(() => {
  for (const close of open.splice(0)) close();
});

const plan = (index: number) => {
  const found = HOME_PLANS[index];
  if (!found) throw new Error(`No house ${String(index)}`);
  return found;
};

const within = ({ minX, maxX, minZ, maxZ }: Bounds, { x, z }: { x: number; z: number }): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

/** A step inside the door of one of the houses. */
const doorstep = (index: number) => {
  const { yard, room, floor } = plan(index).places;
  const inwards = Math.sign((room.minX + room.maxX) / 2 - yard.x);
  const x = inwards > 0 ? room.minX + 1 : room.maxX - 1;
  return { x, y: floor, z: yard.z, yaw: (-inwards * Math.PI) / 2 };
};

/** The people of the story: the player's own mother is one of them, and nobody else's. */
const own = ({ scene }: ReturnType<typeof together>['scene']): Object3D => {
  const story = scene.getObjectByName('story-stage');
  if (!story) throw new Error('No story');
  return story;
};

/** In a room at a place, from a spot, with some way to see who lives where. */
function living(seat: number | null, spawn = doorstep(0)) {
  const game = together(seat, spawn);
  open.push(() => {
    game.scene.dispose();
  });
  const { scene, area, run, room } = game;
  const ask = (name: string): unknown => scene.debugInfo()[name];
  const tenants = (): string => area.homesteads.map(({ tenant }) => tenant[0]).join('');
  const at = (): { x: number; z: number } => ({ x: Number(ask('x')), z: Number(ask('z')) });
  const walk = (x: number, z: number): void => {
    const there = (): boolean => Math.hypot(x - at().x, z - at().z) < 0.25;
    for (let step = 0; step < 14 / DT && !there(); step += 1) {
      const [dx, dz, yaw] = [x - at().x, z - at().z, Number(ask('cameraYaw'))];
      const length = Math.max(Math.hypot(dx, dz), 1e-6);
      run(DT, {
        moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
        moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
      });
    }
    expect(there(), `${String(x)}, ${String(z)}`).toBe(true);
  };
  const press = (): void => {
    run(DT, { interactPressed: true });
  };
  const go = (guest: Guest): void => {
    room.friends = room.friends.filter((friend) => friend !== guest);
  };
  return { ...game, ask, tenants, at, walk, press, go };
}

describe('a house for everybody in a room of friends', () => {
  it('goes by the place in the room, and is the same in every window', () => {
    const seats = [0, 1, 2];
    const seen = seats.map((seat) => {
      const { invite, run, tenants, ask } = living(seat);
      for (const other of seats) if (other !== seat) invite(other, `Bạn ${String(other)}`);
      run(0.2);
      const [house, friends] = [String(ask('home.house')), String(ask('home.friends'))];
      return { house, friends, tenants: tenants().replaceAll('p', 'f') };
    });
    expect(seen.map(({ house }) => house)).toEqual(['home', 'friend-1', 'friend-2']);
    expect(seen.map(({ tenants }) => tenants)).toEqual(Array(3).fill('fffnnnnn'));
    expect(seen[1]?.friends).toBe('home:Bạn 0,friend-2:Bạn 2');
  });

  it('is the one by the gate for whoever plays alone, and those of the lane are shut', () => {
    const { run, tenants, ask, area } = living(null);
    run(0.2);
    expect([ask('home.house'), tenants(), ask('life.word')]).toEqual(['home', 'pnnnnnnn', '']);
    expect(area.homesteads.map(({ house }) => house.open)).toEqual([
      true,
      ...Array<boolean>(7).fill(false),
    ]);
  });

  it('is the one by the gate for each of them in xóm chung, whatever their seat', () => {
    const { run, room, invite, tenants, ask } = living(3);
    room.open = true;
    invite(0);
    invite(1);
    run(0.2);
    expect([ask('home.house'), tenants(), ask('home.friends')]).toEqual(['home', 'pnnnnnnn', '']);
  });

  it('is by the gate, too, for whoever comes when all are taken; the others see no more of it', () => {
    const late = living(8);
    const opener = late.invite(0);
    late.run(0.2);
    expect([late.ask('home.house'), late.tenants(), late.ask('home.friends')]).toEqual([
      'home',
      'pnnnnnnn',
      '',
    ]);
    // The one who opened the room is at home there as well, and is not seen in the other's house.
    const { bed, floor } = plan(0).places;
    const report = (time: number): void => {
      opener.track.push(reportWith({ time, x: bed.out.x, z: bed.out.z, y: floor }));
    };
    for (const time of [1, 1.3]) {
      report(time);
      late.run(0.3);
    }
    expect(late.figures().map(({ visible }) => visible)).toEqual([false]);
  });
});

describe('moving house', () => {
  it('takes the family, the way home and the garden along, and back again', () => {
    const { run, room, ask, tenants, progress, compass, scene } = living(null, {
      ...{ x: 0, y: 0, z: 5.5, yaw: 0 },
    });
    progress.furnishings.add('calendar');
    progress.garden.sow(0, 'spinach');
    run(0.5);
    const mother = (): [number, number] => {
      const { x = 0, z = 0 } = own(scene).getObjectByName('villager-mother')?.position ?? {};
      return [x, z];
    };
    const away = (): number => compass.at(-1)?.home?.distance ?? 0;
    const lives = (index: number): void => {
      const { family, places, id } = plan(index);
      expect(ask('home.house')).toBe(id);
      expect(mother()[0]).toBeCloseTo(family.mother.x);
      expect(mother()[1]).toBeCloseTo(family.mother.z);
      expect(away()).toBeCloseTo(Math.hypot(places.yard.x, places.yard.z - 5.5), -1);
      const dwelling = scene.scene.getObjectByName(`dwelling-${id}`);
      expect(dwelling?.getObjectByName('home-wall')?.visible).toBe(true);
      expect(dwelling?.getObjectByName('garden-crop-0')?.visible).toBe(true);
    };
    lives(0);
    // Into a room, as the third: the place becomes known only a moment later.
    room.seat = 2;
    run(0.5);
    lives(2);
    expect([tenants(), ask('life.word')]).toEqual(['nnpnnnnn', 'self:moved']);
    expect(scene.scene.getObjectByName('dwelling-home')).toBeUndefined();
    room.seat = null;
    run(0.5);
    lives(0);
    expect([tenants(), ask('life.word')]).toEqual(['pnnnnnnn', 'self:moved-back']);
    expect([progress.furnishings.code, progress.garden.isEmpty]).toEqual([1, false]);
  });

  it('leaves nothing of it in the save', () => {
    const { room, run, progress } = living(null);
    const kept = JSON.stringify(progress.getSnapshot());
    room.seat = 4;
    run(0.3);
    expect(JSON.stringify(progress.getSnapshot())).toBe(kept);
    room.seat = null;
    run(0.3);
    expect(JSON.stringify(progress.getSnapshot())).toBe(kept);
  });

  it('gets whoever lies in the bed up, and shows whoever is indoors out of a house that is shut', () => {
    const { bed, yard } = plan(0).places;
    const { run, room, ask, at, press, area, progress } = living(null, {
      ...{ x: bed.out.x, y: bed.floor, z: bed.out.z, yaw: bed.out.yaw },
    });
    progress.clock.restore({ day: 1, time: DAY_BEGINS.night + 30 });
    run(0.3);
    press();
    run(1);
    expect(ask('pastime')).toBe('sleep');
    room.seat = 1;
    run(0.2);
    // Up, awake, and in the yard: the house by the gate is nobody's until somebody opens a room.
    expect([ask('pastime'), progress.clock.day, progress.clock.rushing]).toEqual(['', 1, false]);
    expect(area.homesteads[0]?.house.open).toBe(false);
    expect(Math.hypot(at().x - yard.x, at().z - yard.z)).toBeLessThan(0.6);
    expect(area.world.isCircleFree(at().x, at().z, 0.3, 0.3, 1.2)).toBe(true);
  });

  it('gets whoever sits at dinner up, with mother gone to the new house', () => {
    const [stool] = plan(0).meal.stools;
    if (!stool) throw new Error('No stool');
    const { floor = 0 } = stool;
    const { run, room, ask, press, scene, invite } = living(null, {
      ...{ x: stool.x, y: floor, z: stool.z - 0.6, yaw: 0 },
    });
    run(0.2);
    expect(ask('prompt')).toBe('dine');
    press();
    // Mother comes over from the tea table.
    for (let time = 0; time < 14 && ask('meal.company') !== true; time += 0.5) run(0.5);
    expect([ask('pastime'), ask('meal.company')]).toEqual(['meal', true]);
    // They join a friend, who lives by the gate: from now on they are a guest in this kitchen.
    room.seat = 1;
    invite(0);
    run(0.3);
    expect([ask('pastime') === 'meal', ask('meal.mother')]).toEqual([false, false]);
    const { mother } = plan(1).family;
    const { x, z } = own(scene).getObjectByName('villager-mother')?.position ?? { x: 0, z: 0 };
    expect(Math.hypot(x - mother.x, z - mother.z)).toBeLessThan(0.1);
    run(1);
    expect(ask('prompt')).not.toBe('dine');
  });

  it('shuts the house of whoever leaves, and opens it when they come back', () => {
    const { run, invite, go, tenants, ask, at, walk, area } = living(1);
    const opener = invite(0, 'Tí');
    run(0.3);
    expect([tenants(), ask('home.friends')]).toEqual(['fpnnnnnn', 'home:Tí']);
    // The player is in the house of the friend who opened the room when that one leaves it.
    walk(doorstep(0).x - 1, doorstep(0).z);
    go(opener);
    run(0.1);
    const { yard } = plan(0).places;
    expect(tenants()).toBe('npnnnnnn');
    expect(Math.hypot(at().x - yard.x, at().z - yard.z)).toBeLessThan(0.6);
    expect(area.homesteads[0]?.body.stands).toBe(false);
    invite(0, 'Tí');
    run(0.3);
    expect([tenants(), ask('home.friends')]).toEqual(['fpnnnnnn', 'home:Tí']);
    expect(area.homesteads[0]?.house.open).toBe(true);
  });
});

describe('the parents of a friend', () => {
  /** In the house of Na, who opened the room, at an hour. */
  const visit = (time: number, spawn = doorstep(0)) => {
    const game = living(1, spawn);
    game.progress.clock.restore({ day: 1, time });
    for (const lesson of LESSON_IDS) game.progress.learn(lesson);
    const na = game.invite(0, 'Na');
    /** Na's window tells something, for so long. */
    const tell = (seconds: number, motion: Parameters<typeof reportWith>[0]): void => {
      const from = clock;
      for (; clock < from + seconds; clock += 0.1) {
        na.track.push(reportWith({ time: clock, grounded: 1, ...motion }));
        game.run(0.1);
      }
    };
    let clock = 1;
    return { ...game, na, tell };
  };

  it('greet whoever comes in by the time of the day, as the friend of their child', () => {
    for (const [time, line] of [
      [100, 'visit-morning'],
      [250, 'visit-noon'],
      [400, 'visit-afternoon'],
      [600, 'visit-evening'],
    ] as const) {
      const { run, ask } = visit(time);
      run(1.5);
      expect(ask('life.word'), line).toBe(`host-mother:${line}`);
    }
  });

  it('are spoken to as somebody else’s, and never offer what is for a child of the house', () => {
    const { mother } = plan(0).family;
    const { run, ask, press, walk } = visit(300);
    const [stool] = plan(0).meal.stools;
    if (!stool) throw new Error('No stool');
    run(0.3);
    walk(mother.x - Math.sin(mother.facing) * 1.1, mother.z - Math.cos(mother.facing) * 1.1);
    run(0.3);
    expect([ask('prompt'), ask('prompt.target')]).toEqual(['greetHost', 'host-mother']);
    const lines = new Set<string>();
    for (let time = 0; time < 5; time += 1) {
      press();
      run(0.3);
      lines.add(String(ask('life.word')));
    }
    expect([...lines].every((line) => line.startsWith('host-mother:visit-'))).toBe(true);
    expect(lines.size).toBe(4);
  });

  it('are asleep at night, and he is out in the fields by day', () => {
    const night = visit(DAY_BEGINS.night + 60);
    night.run(1.5);
    expect([night.ask('home.mother'), night.ask('home.father')]).toEqual(['bed', 'bed']);
    expect(night.ask('life.word')).toBe('self:visit-night');
    const day = visit(120);
    day.run(1);
    expect([day.ask('home.mother'), day.ask('home.father')]).toEqual(['post', 'out']);
    const lunch = visit(300);
    lunch.run(1);
    expect([lunch.ask('home.mother'), lunch.ask('home.father')]).toEqual(['post', 'post']);
  });

  it('eat with their own child, and tell a guest whose dinner that is', () => {
    const [stool, other] = plan(0).meal.stools;
    if (!stool || !other) throw new Error('Too few stools');
    const { floor = 0, table } = other;
    // Behind the other stool, in the kitchen.
    const beside = { x: other.x + (other.x - table.x) * 0.9, z: other.z };
    const game = visit(600, { ...beside, y: floor, yaw: 0 });
    const { ask, tell, run, press } = game;
    tell(1.5, { x: 6, z: 6 });
    expect([ask('life.word'), ask('home.mother')]).toEqual(['host-mother:visit-evening', 'post']);
    tell(4, { x: 6, z: 6 });
    expect(ask('life.word')).toBe('host-mother:visit-table');
    // It is not for them, whatever they press.
    expect(ask('prompt')).toBe('');
    press();
    run(0.3);
    expect(ask('pastime')).not.toBe('meal');
    // Na sits down, and her mother comes to the table.
    const { x, z } = stool;
    tell(12, { x, z, y: floor, settled: 1 });
    expect(ask('home.mother')).toBe('table');
    tell(12, { x: 6, z: 6 });
    expect(ask('home.mother')).toBe('post');
  });
});

describe('the story, for whoever lives in the lane of the friends', () => {
  const { family, places } = plan(1);
  const before = ({ x, z, facing }: typeof family.mother) => ({
    ...{ x: x - Math.sin(facing) * 1.1, y: places.floor, z: z - Math.cos(facing) * 1.1 },
    yaw: facing + Math.PI,
  });

  it('has mother there to be talked to, and she speaks to a child of her own', () => {
    const { run, ask, press, progress, invite, huds, room } = living(1, before(family.mother));
    for (const lesson of LESSON_IDS) progress.learn(lesson);
    invite(0);
    run(0.4);
    expect([ask('prompt'), ask('prompt.target')]).toEqual(['talk', 'mother']);
    press();
    run(0.5);
    expect(huds.at(-1)?.dialogue?.speaker).toBe('mother');
    // The room is gone in the middle of a word: so is she, and nobody goes on talking to a wall.
    room.friends = [];
    room.seat = null;
    run(0.3);
    expect(huds.at(-1)?.dialogue).toBeNull();
    expect(ask('home.house')).toBe('home');
  });

  it('has both of them come home there in the evening, and sleep there at night', () => {
    const { run, progress, scene, area } = living(1, before(family.mother));
    for (const lesson of LESSON_IDS) progress.learn(lesson);
    const where = (who: string): { x: number; z: number } => {
      const { x = 0, z = 0 } = own(scene).getObjectByName(`villager-${who}`)?.position ?? {};
      return { x, z };
    };
    progress.clock.restore({ day: 1, time: DAY_BEGINS.night + 90 });
    run(1);
    for (const who of ['mother', 'father'])
      expect(
        area.homesteads.findIndex(({ places: { room } }) => within(room, where(who))),
        who,
      ).toBe(1);
  });
});
