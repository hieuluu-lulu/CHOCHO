import { describe, expect, it } from 'vitest';
import { Footway } from '../../src/game/navigation/Footway';
import type { HomeTrip, HouseDoor } from '../../src/game/navigation/HomeRoads';
import type { ShelterTrip } from '../../src/game/navigation/Shelters';
import type { Spot } from '../../src/game/navigation/Spot';
import { Football } from '../../src/game/pastimes/football/Football';
import { grannyGoesHome } from '../../src/game/pastimes/raid/grannyGoesHome';
import { Granny } from '../../src/game/pastimes/raid/Granny';
import { Homegoers, walkerGoesHome, type WaysHome } from '../../src/game/pastimes/group/Homegoers';
import { Walker } from '../../src/game/pastimes/group/Walker';
import type { Performer } from '../../src/game/pastimes/Pastime';
import type { RaidPlace } from '../../src/game/pastimes/raid/RaidPlace';
import type { WalkPaths } from '../../src/game/pastimes/group/WalkPaths';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { createRandom } from '../../src/utils/createRandom';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { Hush } from '../../src/game/systems/Hush';

const DT = 1 / 60;

/** A house at the end of a lane, twelve meters off to the east. */
function lane(door = true) {
  const house: HouseDoor = { id: 'house', x: 40, z: 0, yaw: 0, beds: 3, swings: true };
  const opened: string[] = [];
  const trips: Spot[] = [];
  const ways = {
    roads: {
      leadHome: ({ x, z }: Spot): HomeTrip => {
        trips.push({ x, z });
        const way = new Footway([
          { x, z },
          { x: x + 6, z },
          { x: x + 12, z },
        ]);
        return { to: door ? house.id : 'beyond', way, door: door ? house : null };
      },
    },
    doors: { open: ({ id }: HouseDoor) => opened.push(id) },
  };
  return { ways, opened, trips };
}

/** What the player sees, told by hand. */
const sight = (seen = true) => ({
  ...{ asleep: false, blind: false, storm: false, clap: 0 },
  sees: () => seen,
});

function company(ways: WaysHome | null, hush = sight()) {
  const walkers = [0, 1, 2].map((who) => new Walker<never>(who, { x: 0, z: who * 2, yaw: 0 }));
  const homegoers = new Homegoers(walkers.map(walkerGoesHome), hush, ways, 5);
  const run = (seconds: number, late: boolean): void => {
    for (let time = 0; time < seconds; time += DT) {
      for (const walker of walkers) walker.step(DT);
      homegoers.step(DT, late);
    }
  };
  return { walkers, homegoers, hush, run };
}

describe('whoever plays outside, in the evening', () => {
  it('walks home before one’s eyes, one after the other, and in by the door', () => {
    const { ways, opened, trips } = lane();
    const { walkers, homegoers, run } = company(ways);
    run(2, false);
    expect(homegoers.left).toBe(false);
    run(0.1, true);
    expect([homegoers.isLeaving(0), homegoers.isLeaving(2)]).toEqual([true, false]);
    run(3.9, true);
    expect(trips).toHaveLength(3);
    // On their feet, and not a step at a time that nobody could take.
    const [first] = walkers;
    if (!first) throw new Error('Nobody');
    expect(first.body.x).toBeGreaterThan(3);
    expect(first.body.x).toBeLessThan(9);
    expect([first.mood, opened, homegoers.isGone(0)]).toEqual(['running', [], false]);
    run(8, true);
    expect(opened).toContain('house');
    expect([0, 1, 2].map((index) => homegoers.isGone(index))).toEqual([true, true, true]);
  });

  it('is back in the morning, where nobody looks', () => {
    const { walkers, homegoers, hush, run } = company(lane().ways);
    run(14, true);
    run(1, false);
    // Not all at once, before the eyes of somebody who stands there.
    expect(homegoers.left).toBe(true);
    hush.sees = () => false;
    run(0.1, false);
    expect(homegoers.left).toBe(false);
    expect(walkers.map(({ body }) => [body.x, body.z])).toEqual([
      [0, 0],
      [0, 2],
      [0, 4],
    ]);
  });

  it('goes when it is time for them alone, and comes on foot where their place is watched', () => {
    const { ways } = lane();
    const walkers = [0, 1].map((who) => new Walker<never>(who, { x: 0, z: who * 2, yaw: 0 }));
    const came: number[] = [];
    let road = false;
    const goers = walkers.map((walker, who) => ({
      ...{ body: walker.body, home: walker.home },
      get arrived() {
        return walkerGoesHome(walker).arrived;
      },
      getReady: () => true,
      setOut: (way: readonly Spot[], pace: number) => {
        walkerGoesHome(walker).setOut(way, pace);
      },
      comeBack: () => came.push(-1),
      comeOnFoot: () => {
        if (road) came.push(who);
        return road;
      },
    }));
    const homegoers = new Homegoers(goers, sight(), ways, 5);
    const run = (seconds: number, late: (index: number) => boolean): void => {
      for (let time = 0; time < seconds; time += DT) {
        for (const walker of walkers) walker.step(DT);
        homegoers.step(DT, late);
      }
    };
    run(14, (index) => index === 1);
    expect([homegoers.isGone(0), homegoers.isLeaving(0), homegoers.isGone(1)]).toEqual([
      ...[false, false, true],
    ]);
    // The road is watched as well: then they wait.
    run(1, () => false);
    expect([came, homegoers.isGone(1)]).toEqual([[], true]);
    road = true;
    run(1, () => false);
    expect([came, homegoers.isGone(1)]).toEqual([[1], false]);
  });

  it('walks on beyond the last house until nobody looks', () => {
    const { homegoers, hush, run } = company(lane(false).ways);
    run(20, true);
    expect(homegoers.isGone(0)).toBe(false);
    hush.sees = () => false;
    run(0.1, true);
    expect(homegoers.isGone(0)).toBe(true);
  });

  it('is gone at once for somebody whose eyes are shut, and never vanishes otherwise', () => {
    const { homegoers, hush, run } = company(null);
    run(10, true);
    // There is no way home from here: they stand and wait.
    expect(homegoers.left).toBe(false);
    hush.blind = true;
    run(DT, true);
    expect([0, 1, 2].map((index) => homegoers.isGone(index))).toEqual([true, true, true]);
  });
});

describe('bà Tám in the evening', () => {
  it('wakes up on her bed, rubs her eyes, and walks home', () => {
    const paths = { lead: () => [] } as unknown as WalkPaths;
    const place = { bench: { granny: { x: 0, z: 0, yaw: 0 } }, lookouts: [] };
    const granny = new Granny({
      place: place as unknown as RaidPlace,
      paths: () => paths,
      world: new CollisionWorld([], { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }),
      random: () => 0.5,
      grab: () => undefined,
      onAlarm: () => undefined,
    });
    const homegoers = new Homegoers([grannyGoesHome(granny)], sight(), lane().ways, 5);
    const moods = new Set<string>();
    const run = (seconds: number, late: boolean): void => {
      for (let time = 0; time < seconds; time += DT) {
        granny.think(DT, [], false);
        homegoers.step(DT, late);
        moods.add(granny.mood);
      }
    };
    run(1, false);
    expect([...moods]).toEqual(['dozing']);
    run(20, true);
    expect([...moods]).toEqual(['dozing', 'waking', 'running', 'idle']);
    expect(homegoers.isGone(0)).toBe(true);
    homegoers.reset();
    expect([granny.mood, granny.body.x]).toEqual(['dozing', 0]);
  });
});

describe('the football field in the evening', () => {
  function evening(seen = true) {
    const { football: field } = NEIGHBORHOOD_PASTIMES;
    if (!field) throw new Error('No field');
    const hush = new Hush();
    // The camera stands in the south and looks north, over all of it.
    hush.look(field.x, field.south + 20, 0, seen ? -1 : 1);
    const day = { open: true };
    const { ways, opened } = lane();
    const game = new Football(field, [], createRandom(3), () => undefined, {
      ...{ hush, ways },
      open: () => day.open,
    });
    const position = { x: field.x, y: 0, z: field.south + 12 };
    const player = { position, facing: 0, horizontalSpeed: 0 } as unknown as Performer;
    const run = (seconds: number): void => {
      for (let time = 0; time < seconds; time += DT) game.update(DT, player);
    };
    return { field, game, hush, day, opened, run };
  }

  it('is left with the ball under Tèo’s arm: nobody plays in the dark, and nobody vanishes', () => {
    const { field, game, day, opened, run } = evening();
    run(3);
    expect(game.deserted).toBe(false);
    day.open = false;
    let before = game.kids.map(({ x, z }) => ({ x, z }));
    let picked = -1;
    for (let time = 0; time < 40; time += DT) {
      run(DT / 2);
      if (picked < 0 && game.night.picks) picked = time;
      game.kids.forEach(({ x, z }, index) => {
        const was = before[index] ?? { x, z };
        // Everybody moves as fast as legs go, all the way home.
        expect(Math.hypot(x - was.x, z - was.z)).toBeLessThan(6 * DT);
      });
      before = game.kids.map(({ x, z }) => ({ x, z }));
      if (game.night.isLeaving(0)) {
        const { position } = game.ball;
        expect(Math.hypot(position.x - game.striker.x, position.z - game.striker.z)).toBeLessThan(
          1,
        );
        if (game.night.hug >= 1) expect(position.y).toBeCloseTo(0.7);
      }
    }
    expect(picked).toBeGreaterThanOrEqual(0);
    expect(picked).toBeLessThan(8);
    expect(opened.length).toBeGreaterThan(0);
    expect([0, 1, 2].map((index) => game.night.isGone(index))).toEqual([true, true, true]);
    // Nobody bumps into somebody who is not there.
    expect(game.solids.every(({ maxY }) => maxY < -400)).toBe(true);
    expect(game.distanceFrom({ x: field.x, y: 0, z: field.north + 9 }, false)).toBe(Infinity);
  });

  it('is played on in the morning, with the ball back in the middle', () => {
    const { field, game, hush, day, run } = evening();
    day.open = false;
    run(40);
    day.open = true;
    run(1);
    expect(game.deserted).toBe(true);
    hush.look(field.x, field.south + 20, 0, 1);
    run(DT);
    expect([game.deserted, game.night.picks]).toEqual([false, false]);
    expect(game.solids.every(({ minY }) => minY === 0)).toBe(true);
    expect(Math.abs(game.ball.position.z - (field.north + field.south) / 2)).toBeLessThan(3);
  });
});

/** A roof eight meters to the north, with room for so many; the last of them goes in by a door. */
function roof(room = 3, door = false) {
  const { ways, opened } = lane();
  const house: HouseDoor = { id: 'shed', x: 0, z: -9, yaw: 0, beds: 0, swings: true };
  const taken = new Set<number>();
  const shelters = {
    lead: ({ x, z }: Spot, seed: number): ShelterTrip | null => {
      if (taken.size >= room) return null;
      taken.add(seed);
      const way = new Footway([
        { x, z },
        { x, z: -8 },
      ]);
      return { way, door: door ? house : null, yaw: Math.PI, leave: () => taken.delete(seed) };
    },
  };
  return { ways: { ...ways, shelters }, opened, taken };
}

describe('whoever plays outside, in a thunderstorm', () => {
  it('runs for the roof, waits there looking out, and walks back to the game', () => {
    const { ways, taken } = roof();
    const { walkers, homegoers, hush, run } = company(ways);
    hush.storm = true;
    run(0.3, true);
    expect(homegoers.coverOf(0)).toBe('runs');
    const before = walkers[0]?.body.z ?? 0;
    run(1, true);
    // Much faster than they walk home in the evening.
    expect(before - (walkers[0]?.body.z ?? 0)).toBeGreaterThan(3);
    run(8, true);
    expect([0, 1, 2].map((index) => homegoers.coverOf(index))).toEqual(['under', 'under', 'under']);
    expect(walkers.every(({ body }) => Math.abs(body.z + 8) < 0.1)).toBe(true);
    expect(Math.abs(walkers[0]?.body.facing ?? 0)).toBeCloseTo(Math.PI, 1);
    expect([homegoers.left, homegoers.isGone(1), taken.size]).toEqual([true, false, 3]);

    hush.storm = false;
    run(0.1, false);
    expect(homegoers.coverOf(2)).toBe('under');
    run(5, false);
    expect(homegoers.coverOf(2)).toBe('returns');
    run(20, false);
    expect([homegoers.left, taken.size]).toEqual([false, 0]);
    walkers.forEach(({ body, home, mood }) => {
      expect([body.awayFrom(home.x, home.z) < 0.1, mood]).toEqual([true, 'idle']);
    });
  });

  it('goes in by a door if that is nearest, and comes out by it again', () => {
    const { ways, opened } = roof(3, true);
    const { homegoers, hush, run } = company(ways);
    hush.storm = true;
    run(8, true);
    expect([0, 1, 2].every((index) => homegoers.isGone(index))).toBe(true);
    opened.length = 0;
    hush.storm = false;
    run(6, false);
    expect(opened).toContain('shed');
    expect(homegoers.isGone(0)).toBe(false);
    run(20, false);
    expect(homegoers.left).toBe(false);
  });

  it('holds their hands over their head where there is no room left', () => {
    const { ways } = roof(2);
    const { walkers, homegoers, hush, run } = company(ways);
    hush.storm = true;
    run(9, true);
    expect(homegoers.coverOf(2)).toBe('runs');
    expect(walkers[2]?.body.z).toBe(4);
    hush.storm = false;
    run(0.1, false);
    expect(homegoers.coverOf(2)).toBeNull();
  });

  it('is back at once where nobody looks, and goes home if it has got dark meanwhile', () => {
    const { ways, taken } = roof();
    const unseen = company(ways, sight(false));
    unseen.hush.storm = true;
    unseen.run(9, true);
    unseen.hush.storm = false;
    unseen.run(4.2, false);
    expect([unseen.homegoers.left, taken.size]).toEqual([false, 0]);

    const late = company(roof().ways);
    late.hush.storm = true;
    late.run(9, true);
    late.hush.storm = false;
    late.run(40, true);
    expect([0, 1, 2].every((index) => late.homegoers.isGone(index))).toBe(true);
    expect(late.walkers[0]?.body.x).toBeCloseTo(12, 0);
  });
});
