import { describe, expect, it } from 'vitest';
import { FAIR_HOURS, FAIR_WALK } from '../../src/data/fair';
import { Footway } from '../../src/game/navigation/Footway';
import type { HomeTrip, HouseDoor } from '../../src/game/navigation/HomeRoads';
import type { Spot } from '../../src/game/navigation/Spot';
import { FairGoers, type FairGoersSources } from '../../src/game/pastimes/fair/FairGoers';
import type { WaysHome } from '../../src/game/pastimes/group/Homegoers';
import type { Stand } from '../../src/game/pastimes/group/Stand';
import { Walker } from '../../src/game/pastimes/group/Walker';
import { FairNight } from '../../src/game/systems/FairNight';
import { NEIGHBORHOOD_FAIR } from '../../src/game/world/neighborhood/fairGround';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 20;
const [LEAVES] = FAIR_HOURS.leaves;

/** Houses beside a straight road, `far` meters from wherever somebody is. */
function lane(far = 50, door = true) {
  const opened = new Set<string>();
  const trips: Spot[] = [];
  const houses = [0, 1, 2].map((id): HouseDoor => ({
    ...{ id: `house-${String(id)}`, x: far, z: id * 10, yaw: 0, beds: 2, swings: true },
  }));
  const ways: WaysHome = {
    roads: {
      leadHome: ({ x, z }, _, taken): HomeTrip | null => {
        trips.push({ x, z });
        const house = houses.find((each) => taken(each) < each.beds);
        if (door && !house) return null;
        const way = new Footway([
          { x, z },
          { x: far, z: house?.z ?? 0 },
        ]);
        return { to: house?.id ?? 'beyond', way, door: door && house ? house : null };
      },
    },
    doors: { open: ({ id }) => opened.add(id) },
  };
  return { ways, opened, trips };
}

/** An evening of some people of the village, whom the player sees or not. */
function evening(
  ways: WaysHome | null,
  stands: readonly Stand[] = [0, 1, 2].map((z) => ({ x: 0, z: z * 2, yaw: 0 })),
  more: Partial<FairGoersSources> = {},
) {
  const walkers = stands.map((stand, who) => new Walker<'plays'>(who, stand));
  const night = new FairNight();
  const hush = { blind: false, seen: true, sees: () => hush.seen };
  const goers = new FairGoers(walkers, { night, hush, ways, seed: 5, ...more });
  const day = { day: 2, time: 500 };
  const step = (): void => {
    night.step({ ...day, engaged: false, told: null }, DT);
    goers.step(DT);
    for (const walker of walkers) walker.step(DT);
  };
  const until = (time: number, each: () => void = () => undefined): void => {
    for (; day.time < time; day.time += DT) {
      step();
      each();
    }
  };
  const all = <T>(what: (index: number) => T): T[] => walkers.map((_, index) => what(index));
  return { walkers, night, hush, goers, day, step, until, all };
}

describe('who goes to the fair', () => {
  it('comes out of a door and walks there, and walks home again when it is over', () => {
    const { ways, opened } = lane();
    const { walkers, goers, until, all } = evening(ways);
    until(FAIR_WALK.earliest);
    expect(all((index) => goers.isGone(index))).toEqual([true, true, true]);
    expect(goers.anybody).toBe(false);
    const came: number[] = [];
    let last = walkers.map(({ body: { x, z } }) => ({ x, z }));
    const watch = (): void => {
      walkers.forEach(({ body: { x, z } }, index) => {
        const before = last[index];
        // From the first step out of the door nobody is anywhere without having walked there.
        if (before && !goers.isGone(index) && came[index] !== undefined)
          expect(Math.hypot(x - before.x, z - before.z)).toBeLessThan(
            FAIR_WALK.pace.most * DT * 1.5,
          );
        if (came[index] === undefined && goers.isOnTheWay(index)) {
          came[index] = x;
          expect(goers.doorOf(index)).not.toBeNull();
        }
      });
      last = walkers.map(({ body: { x, z } }) => ({ x, z }));
    };
    until(FAIR_HOURS.choi[0], watch);
    expect(came.map((x) => Math.round(x))).toEqual([50, 50, 50]);
    expect(opened.size).toBe(2);
    expect(all((index) => goers.isHere(index))).toEqual([true, true, true]);
    walkers.forEach(({ body, home }) => {
      expect(body.awayFrom(home.x, home.z)).toBeLessThan(0.1);
    });
    opened.clear();
    until(LEAVES, watch);
    expect(all((index) => goers.isHere(index))).toEqual([true, true, true]);
    until(FAIR_HOURS.over, watch);
    expect(all((index) => goers.isGone(index))).toEqual([true, true, true]);
    expect(opened.size).toBe(2);
    expect(walkers.every(({ body }) => Math.abs(body.x - 50) < 0.2)).toBe(true);
  });

  it('sets out one by one, each at an hour and a pace of their own', () => {
    const { goers, until, all } = evening(lane().ways);
    const out = new Map<number, number>();
    const back = new Map<number, number>();
    let hour = 500;
    until(FAIR_HOURS.over, () => {
      hour += DT;
      all((index) => {
        if (goers.isOnTheWay(index))
          (hour < LEAVES ? out : back).set(index, (hour < LEAVES ? out : back).get(index) ?? hour);
      });
    });
    for (const times of [out, back])
      expect(new Set([...times.values()].map(Math.round)).size).toBe(3);
  });

  it('sets out earlier and walks faster if it is far', () => {
    const { goers, until, all, walkers } = evening(lane(105).ways);
    until(FAIR_WALK.earliest - 1);
    expect(goers.anybody).toBe(false);
    until(FAIR_HOURS.choi[0] + 0.5);
    expect(all((index) => goers.isHere(index))).toEqual([true, true, true]);
    until(FAIR_HOURS.over);
    expect(goers.anybody).toBe(false);
    expect(walkers.every(({ body }) => body.x > 104)).toBe(true);
  });

  it('is at the stall before it opens, if they have to be', () => {
    const [opens] = FAIR_HOURS.open;
    const { goers, until, all } = evening(lane(60).ways, undefined, { by: () => opens });
    until(opens);
    expect(all((index) => goers.isHere(index))).toEqual([true, true, true]);
  });

  it('is there at once for whoever comes into the middle of it, or on the way', () => {
    const late = evening(lane().ways);
    late.day.time = 800;
    late.step();
    expect(late.all((index) => late.goers.isHere(index))).toEqual([true, true, true]);

    // Whoever has slept, and wakes up in the middle of it.
    const slept = evening(lane().ways);
    slept.until(560);
    slept.day.time = 700;
    slept.step();
    expect(slept.all((index) => slept.goers.isHere(index))).toEqual([true, true, true]);
    // And whoever wakes up while they go home finds them on the road, or gone.
    slept.day.time = 965;
    slept.step();
    expect(slept.all((index) => slept.goers.isOnTheWay(index))).toContain(true);
    slept.walkers.forEach(({ body }, index) => {
      if (slept.goers.isOnTheWay(index)) expect(body.x).toBeGreaterThan(0.5);
    });
    slept.day.time = 100;
    slept.day.day = 3;
    slept.step();
    expect(slept.goers.anybody).toBe(false);
  });

  it('leaves whoever plays at their place where they are when eyes are shut for a moment', () => {
    const { goers, hush, walkers, until, day } = evening(lane().ways);
    until(700);
    const [first] = walkers;
    if (!first) throw new Error('Nobody');
    first.stay('plays');
    first.body.x = -3;
    hush.blind = true;
    until(day.time + 1);
    expect([first.mood, first.body.x, goers.isHere(0)]).toEqual(['plays', -3, true]);
  });

  it('goes home from wherever they are by then, to their own door, and only once they are ready', () => {
    const { ways, trips } = lane();
    const { goers, walkers, until } = evening(ways);
    until(900);
    const [first] = walkers;
    if (!first) throw new Error('Nobody');
    const door = goers.doorOf(0);
    first.stay('plays');
    [first.body.x, first.body.z] = [-20, 9];
    until(FAIR_HOURS.leaves[1] + 1);
    // They play on: nobody is torn away from what they do.
    expect([goers.isHere(0), first.body.x]).toEqual([true, -20]);
    trips.length = 0;
    first.put({ x: -20, z: 9, yaw: 0 }, 'idle');
    until(FAIR_HOURS.leaves[1] + 2);
    expect(trips).toEqual([{ x: -20, z: 9 }]);
    expect([goers.isOnTheWay(0), goers.doorOf(0)]).toEqual([true, door]);
    expect(first.body.x).toBeGreaterThan(-20);
    expect(first.body.x).toBeLessThan(-15);
  });

  it('asks whoever poses them to let go of them first', () => {
    const asked: number[] = [];
    let free = false;
    const ready = (index: number): boolean => {
      asked.push(index);
      return free;
    };
    const { goers, until, all } = evening(lane().ways, undefined, { ready });
    until(LEAVES);
    expect(asked).toEqual([]);
    until(FAIR_HOURS.leaves[1] + 1);
    expect([new Set(asked).size, all((index) => goers.isHere(index))]).toEqual([
      ...[3, [true, true, true]],
    ]);
    free = true;
    until(FAIR_HOURS.leaves[1] + 1.2);
    expect(all((index) => goers.isOnTheWay(index))).toEqual([true, true, true]);
  });

  it('neither pops up nor vanishes before anybody’s eyes where there is no way on foot', () => {
    const { goers, hush, until, all } = evening(null);
    until(700);
    expect(goers.anybody).toBe(false);
    hush.seen = false;
    until(701);
    expect(all((index) => goers.isHere(index))).toEqual([true, true, true]);
    hush.seen = true;
    until(1010);
    expect(all((index) => goers.isHere(index))).toEqual([true, true, true]);
    hush.seen = false;
    until(1011);
    expect(goers.anybody).toBe(false);
  });

  it('comes from beyond the last house, and goes back there, only where nobody looks', () => {
    const { goers, hush, until, walkers } = evening(lane(40, false).ways);
    until(700);
    expect(goers.anybody).toBe(false);
    hush.seen = false;
    until(740);
    hush.seen = true;
    until(1012);
    expect(walkers.every(({ body }) => Math.abs(body.x - 40) < 0.1)).toBe(true);
    expect(goers.anybody).toBe(true);
    hush.seen = false;
    until(1012.2);
    expect(goers.anybody).toBe(false);
  });

  it('stays at home on every other evening', () => {
    const { goers, day, until } = evening(lane().ways);
    day.day = 3;
    until(1010, () => {
      expect(goers.anybody).toBe(false);
    });
  });
});

describe('the way to the fair in Xóm Quẹo', () => {
  it('is found by everybody, there and home in time, with no more than one search in a step', () => {
    const { world, nav } = createNeighborhoodNav();
    const roads = createHomeRoads(world, nav.graph);
    for (let step = 0; step < 90; step += 1) roads.prepare();
    let searches = 0;
    const ways: WaysHome = {
      roads: {
        leadHome: (...asked) => {
          searches += 1;
          return roads.leadHome(...asked);
        },
      },
      doors: { open: () => undefined },
    };
    const { sellers, watchers, huts } = NEIGHBORHOOD_FAIR;
    const stands = [...sellers, ...watchers, ...huts.map(({ foot, yaw }) => ({ ...foot, yaw }))];
    const [opens] = FAIR_HOURS.open;
    const by = (index: number): number => (index < sellers.length ? opens : FAIR_HOURS.choi[0]);
    const { goers, until, all, walkers } = evening(ways, stands, { by });
    const check = (): void => {
      expect(searches).toBeLessThanOrEqual(1);
      searches = 0;
    };
    until(opens, check);
    expect(sellers.map((_, index) => goers.isHere(index))).toEqual(sellers.map(() => true));
    until(FAIR_HOURS.choi[0], check);
    expect(all((index) => goers.isHere(index)).filter((here) => !here)).toEqual([]);
    // Nobody shares a door with half the village.
    const doors = all((index) => goers.doorOf(index)?.id);
    expect(doors.every((door) => door !== undefined)).toBe(true);
    expect(new Set(doors).size).toBeGreaterThan(3);
    until(LEAVES, check);
    walkers.forEach(({ body, home }) => {
      expect(body.awayFrom(home.x, home.z)).toBeLessThan(0.15);
    });
    until(FAIR_HOURS.over, check);
    expect(goers.anybody).toBe(false);
  });
});
