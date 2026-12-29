// @vitest-environment jsdom
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { STAND_COUNT } from '../../shared/village';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { BORROW_CONFIG } from '../../src/data/borrowing';
import { DAY_BEGINS } from '../../src/data/day';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { occupy, type BicycleStand } from '../../src/game/entities/Bicycle/BicycleStand';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { LEFT, RIGHT, spotBeside } from '../../src/game/entities/Bicycle/spotBeside';
import { Borrowing } from '../../src/game/systems/Borrowing';
import { RideSystem } from '../../src/game/systems/RideSystem';
import { wayHome } from '../../src/game/systems/wayHome';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import { FRIENDS_LANE } from '../../src/game/world/countryside/friendsLaneLayout';
import { CULVERT } from '../../src/game/world/countryside/southLayout';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { NEIGHBORHOOD_ENCOUNTERS } from '../../src/game/world/neighborhood/neighborhoodPlay';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import type { Area } from '../../src/game/world/Area';
import { MARKERS } from '../../src/studio/map/markers';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { playAlone } from './playAlone';

vi.setConfig({ testTimeout: 240_000 });

const DT = 1 / 60;
/** The first of those before the village hall, and the lane beside the hall, up to the fields. */
const HALL = 14;
const LANE = { x: FRIENDS_LANE.x, z: -31 } as const;
const PASSAGE = { x: FRIENDS_LANE.passage, z: -13 } as const;
const SQUARE = { x: 30, z: -5 } as const;
const { radius, stepHeight, height } = PLAYER_CONFIG;

function standOf(area: Area, index: number): BicycleStand {
  const stand = area.stands[index];
  if (!stand) throw new Error(`There is no stand ${String(index)}`);
  return stand;
}

/** Somebody who has just come up to one of the bicycles, from behind it. */
function beside(index: number, changes: Partial<Area> = {}) {
  const area = createNeighborhood(createFakeAssets());
  const stand = standOf(area, index);
  const spot = spotAt(area, stand);
  const game = playAlone({ ...spot, y: stand.y, yaw: 0 }, changes);
  const { run, hud, until, read, ask } = game;
  run(0.3);
  /** The one before them is asked for, and lent. */
  const borrow = (): void => {
    run(DT, { interactPressed: true });
    until('it is theirs', () => hud().riding, 5);
  };
  const apart = (): number => Math.hypot(read('x') - stand.x, read('z') - stand.z);
  /** Rides or walks to so close to a spot, or for so long towards it. */
  const goTo = (x: number, z: number, reach = 0.5): void => {
    for (let step = 0; step < 40 / DT; step += 1) {
      if (Math.hypot(read('x') - x, read('z') - z) <= reach) return;
      run(DT, game.towards(x, z));
    }
    throw new Error(
      `Got to ${read('x').toFixed(1)}, ${read('z').toFixed(1)}, not to ${String(x)}, ${String(z)}`,
    );
  };
  const goUpTheLane = (seconds: number): void => {
    // Into the passage first, past the fence of the hall.
    for (let step = 0; step < seconds / DT; step += 1) {
      const { x, z } = read('z') > PASSAGE.z ? PASSAGE : LANE;
      run(DT, game.towards(x, z));
    }
  };
  const phase = (): string => String(ask('loan.phase'));
  return { ...game, stand, borrow, apart, goTo, goUpTheLane, phase };
}

/** One of those across the road from the market. */
const atMarket = (stands: readonly BicycleStand[]): number =>
  stands.findIndex(({ x, z }) => Math.hypot(x - 53.4, z - 12.9) < 1.5);

/** Somewhere to stand from where it can be reached. */
function spotAt({ world }: Area, { x, y, z, yaw }: BicycleStand): { x: number; z: number } {
  const reach = 1;
  for (let turn = 0; turn < 16; turn += 1) {
    const heading = yaw + Math.PI + (turn % 2 === 0 ? 1 : -1) * Math.ceil(turn / 2) * (Math.PI / 8);
    const spot = { x: x - Math.sin(heading) * reach, z: z - Math.cos(heading) * reach };
    if (world.isCircleFree(spot.x, spot.z, radius, y + stepHeight, y + height)) return spot;
  }
  throw new Error(`Nobody gets at the bicycle at ${String(x)}, ${String(z)}`);
}

describe('the bicycles that stand about', () => {
  const area = createNeighborhood(createFakeAssets());
  const { world, stands } = area;

  it('are as many as the messages know, and none looks like the one beside it', () => {
    expect(stands).toHaveLength(STAND_COUNT);
    for (const one of stands)
      for (const other of stands)
        if (one !== other && Math.hypot(one.x - other.x, one.z - other.z) < 2)
          expect(one.color).not.toBe(other.color);
  });

  it('can each be reached, and ridden away from where they stand', () => {
    for (const stand of stands) {
      expect(() => spotAt(area, stand)).not.toThrow();
      occupy(stand, false);
      const farthest = Array.from({ length: 12 }, (_, turn) => {
        const bicycle = new Bicycle(world, stand);
        bicycle.mount();
        const yaw = (turn * Math.PI) / 6;
        let crashed = false;
        for (let step = 0; step < 3 / DT; step += 1) {
          bicycle.step(DT, actionsWith({ moveY: 1 }), yaw);
          crashed ||= bicycle.crashed;
        }
        const { x, z } = bicycle.position;
        return crashed ? 0 : Math.hypot(x - stand.x, z - stand.z);
      });
      occupy(stand, true);
      expect(Math.max(...farthest)).toBeGreaterThan(5);
    }
  });

  it('can each be brought back by hand, by whoever gets off close to it', () => {
    for (const stand of stands) {
      const { x, y, z, yaw } = stand;
      occupy(stand, false);
      const [home, feet] = [new Vector3(x, y, z), new Vector3()];
      const ways = Array.from({ length: 12 }, (_, index) => {
        const heading = yaw + (index * Math.PI) / 6;
        const at = new Vector3(x - Math.sin(heading) * 1.8, y, z - Math.cos(heading) * 1.8);
        spotBeside(world, at, yaw, [LEFT, RIGHT], feet);
        return wayHome(world, at, feet, home, yaw);
      });
      occupy(stand, true);
      const found = ways.filter((way) => way !== null);
      expect(found.length, `${String(x)}, ${String(z)}`).toBeGreaterThan(2);
      for (const way of found) {
        expect(way.bicycle.at(-1)?.distanceTo(home)).toBeLessThan(1e-6);
        expect(way.feet.at(-1)?.distanceTo(home)).toBeLessThan(1.01);
      }
    }
  });

  it('block no way: whoever could get past without them still can', () => {
    const [cell, reach] = [0.25, 5];
    const size = Math.round((reach * 2) / cell) + 1;
    /** Which spots around it belong together, for somebody on foot. */
    const regions = ({ x, y, z }: BicycleStand): Int32Array => {
      const region = new Int32Array(size * size).fill(-1);
      const isFree = (at: number): boolean => {
        const [sx, sz] = [x - reach + (at % size) * cell, z - reach + Math.floor(at / size) * cell];
        return world.isCircleFree(sx, sz, radius, y + stepHeight, y + height);
      };
      const free = Array.from({ length: size * size }, (_, at) => isFree(at));
      let count = 0;
      for (let start = 0; start < free.length; start += 1) {
        if (!free[start] || region[start] !== -1) continue;
        const queue = [start];
        region[start] = count;
        for (let at = queue.pop(); at !== undefined; at = queue.pop())
          for (const [dx, dz] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as const) {
            const [cx, cz] = [(at % size) + dx, Math.floor(at / size) + dz];
            const next = cz * size + cx;
            if (cx < 0 || cz < 0 || cx >= size || cz >= size) continue;
            if (!free[next] || region[next] !== -1) continue;
            region[next] = count;
            queue.push(next);
          }
        count += 1;
      }
      return region;
    };
    for (const stand of stands) {
      occupy(stand, false);
      const without = regions(stand);
      occupy(stand, true);
      const now = regions(stand);
      /** How large each part of what belonged together before is now. */
      const parts = new Map<number, Map<number, number>>();
      for (const [at, after] of now.entries()) {
        const before = without[at] ?? -1;
        if (after === -1 || before === -1) continue;
        const sizes = parts.get(before) ?? new Map<number, number>();
        parts.set(before, sizes.set(after, (sizes.get(after) ?? 0) + 1));
      }
      // A corner behind one of them, too small for anybody to turn round in, leads nowhere.
      for (const sizes of parts.values())
        expect(
          [...sizes.values()].filter((spots) => spots * cell * cell > 0.25).length,
        ).toBeLessThan(2);
    }
  });
});

describe('the map of the studio', () => {
  it('shows every place where some of them stand, and how many', () => {
    const places = MARKERS.filter(({ id }) => id.startsWith('game-borrow-'));
    const { stands } = createNeighborhood(createFakeAssets());
    const counts = new Map(places.map(({ id }) => [id, 0]));
    for (const stand of stands) {
      const near = places.filter((at) => Math.hypot(at.x - stand.x, at.z - stand.z) < 3);
      expect(near).toHaveLength(1);
      for (const { id } of near) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const { id, facts } of places) expect(facts[0]?.[1]).toBe(String(counts.get(id)));
  });
});

describe('borrowing one', () => {
  it('takes a question, an answer, and somebody who turns round to give it', () => {
    const { run, hud, ask, phase, apart } = beside(HALL);
    expect(hud().prompt).toEqual({ action: 'borrow', target: 'bicycle' });
    run(DT, { interactPressed: true });
    expect(phase()).toBe('asks');
    expect(hud().word).toMatchObject({ who: 'you', line: 'bike-ask' });
    expect(hud().prompt).toBeNull();
    run(1.1);
    const { who, line, tone } = hud().word ?? {};
    expect(['co', 'chu', 'ba', 'ong']).toContain(who);
    expect(['bike-yes', 'bike-sure', 'bike-careful', 'bike-brakes']).toContain(line);
    expect(tone).toBe('kind');
    expect(hud().riding).toBe(false);
    run(1);
    expect(hud().riding).toBe(true);
    expect([phase(), ask('loan')]).toEqual(['has', HALL + 1]);
    expect(apart()).toBeLessThan(0.5);
  });

  it('leaves the stand empty, and has whoever brings it back thanked for it', () => {
    const game = beside(HALL);
    const { run, hud, ask, phase, borrow, stand, goTo, read, until } = game;
    const [ownX, ownZ] = [read('bicycle.x'), read('bicycle.z')];
    borrow();
    const from = { x: read('x'), z: read('z') };
    goTo(SQUARE.x, SQUARE.z, 1);
    expect(Math.hypot(read('x') - from.x, read('z') - from.z)).toBeGreaterThan(4);
    run(DT, { interactPressed: true });
    expect(game.sounds.some(({ cue }) => cue === 'bell')).toBe(true);
    // Over the square before the hall, and up to it from behind.
    goTo(SQUARE.x, SQUARE.z, 1);
    goTo(stand.x, stand.z, 1.9);
    run(DT, { jumpPressed: true });
    expect(hud().riding).toBe(false);
    expect(phase()).toBe('returns');
    until('it is back', () => phase() === 'none', 3);
    expect(hud().word?.line).toBe('bike-thanks');
    expect(ask('loan')).toBe(0);
    run(0.5);
    // They have wheeled it there, and stand beside it.
    expect(game.apart()).toBeLessThan(1);
    // It can be had again, and their own never moved.
    expect(hud().prompt?.action).toBe('borrow');
    expect([read('bicycle.x'), read('bicycle.z')]).toEqual([ownX, ownZ]);
  });

  it('comes after their own bicycle, if both are in reach', () => {
    const { x, z } = standOf(createNeighborhood(createFakeAssets()), HALL);
    const { hud, run } = beside(HALL, { bicycle: { x: x + 0.7, z: z + 1.1, yaw: 0 } });
    expect(hud().prompt?.action).toBe('mount');
    run(DT, { interactPressed: true });
    run(DT);
    expect(hud().riding).toBe(true);
  });

  it('lets nobody have two of them', () => {
    const { run, hud, borrow, phase, ask, goUpTheLane, towards } = beside(HALL);
    borrow();
    run(DT, { jumpPressed: true });
    run(1);
    // That was where it belongs: once more, and off it a little way away.
    borrow();
    goUpTheLane(1.2);
    run(1);
    run(DT, { jumpPressed: true });
    expect(phase()).toBe('has');
    const neighbour = standOf(createNeighborhood(createFakeAssets()), HALL + 1);
    for (let step = 0; step < 600 && ask('prompt') !== 'borrow'; step += 1)
      run(DT, towards(neighbour.x, neighbour.z));
    expect(ask('prompt')).toBe('borrow');
    run(DT, { interactPressed: true });
    expect(hud().word?.line).toBe('bike-first');
    expect([phase(), ask('loan')]).toEqual(['has', HALL + 1]);
  });

  it('is not possible at night, with nobody there to ask', () => {
    const night = beside(HALL);
    night.progress.clock.restore({ day: 1, time: DAY_BEGINS.night + 120 });
    night.run(3);
    expect(night.hud().prompt?.action).toBe('borrow');
    night.run(DT, { interactPressed: true });
    expect(night.hud().word).toMatchObject({ who: 'you', line: 'bike-nobody' });
    night.run(3);
    expect([night.phase(), night.hud().riding]).toEqual(['none', false]);
  });

  it('nor in a storm, when everybody has run home', () => {
    const storm = beside(HALL);
    storm.until(
      'a storm comes up',
      () => storm.scene.bring('shower') || storm.ask('chance.on') === 'shower',
    );
    storm.until('it pours', () => storm.ask('storm.rain') === 1, 60);
    storm.run(DT, { interactPressed: true });
    expect(storm.hud().word?.line).toBe('bike-nobody');
    storm.run(3);
    expect([storm.phase(), storm.hud().riding]).toEqual(['none', false]);
  });

  it('is over when the player starts anew: it is back on its stand', () => {
    const { run, borrow, phase, hud, read, scene, goUpTheLane } = beside(HALL);
    borrow();
    goUpTheLane(2);
    scene.respawnPlayer();
    run(0.2);
    expect([phase(), hud().riding]).toEqual(['none', false]);
    expect(hud().prompt?.action).toBe('borrow');
    expect(read('speed')).toBe(0);
  });
});

describe('a run on a borrowed bicycle', () => {
  it('is ridden on that one, while their own stays where it is', () => {
    const { runs } = NEIGHBORHOOD_ENCOUNTERS;
    const course = runs?.find(({ id }) => id === 'bell-ride');
    const { stands } = createNeighborhood(createFakeAssets());
    const index = atMarket(stands);
    const first = course?.markers[0];
    if (!course || !first) throw new Error('No such run');
    const { run, hud, read, ask, borrow, goTo, until } = beside(index);
    const own = [read('bicycle.x'), read('bicycle.z')];
    borrow();
    const { start } = course;
    // Over the culvert, not through the ditch.
    const over = (CULVERT.west + CULVERT.east) / 2;
    for (const [x, z] of [
      [over, 14],
      [over, 8],
      [start.x - 3, start.z],
    ] as const)
      goTo(x, z, 1);
    run(1);
    run(DT, { jumpPressed: true });
    goTo(start.x, start.z, 0.6);
    until('the run can begin', () => hud().prompt?.action === 'run', 3);
    run(DT, { interactPressed: true });
    expect([hud().riding, ask('loan')]).toEqual([true, index + 1]);
    expect(hud().encounter).toMatchObject({ kind: 'run', run: 'bell-ride', collected: 0 });
    goTo(first.x, first.z, 1.5);
    run(DT, { interactPressed: true });
    expect(hud().encounter).toMatchObject({ collected: 1 });
    expect([read('bicycle.x'), read('bicycle.z')]).toEqual(own);
  });
});

describe('one that is not brought back', () => {
  it('is asked after once, and in the end stands where it belongs again', () => {
    const { stands } = createNeighborhood(createFakeAssets());
    const { run, borrow, phase, hud, until, ask, goTo } = beside(atMarket(stands));
    borrow();
    // Over the culvert onto the road, and along that on foot.
    const over = (CULVERT.west + CULVERT.east) / 2;
    goTo(over, 14, 1);
    goTo(over, 7, 1);
    run(1);
    run(DT, { jumpPressed: true });
    expect(phase()).toBe('has');
    goTo(over - 25, 5);
    expect(Number(ask('loan.left'))).toBeGreaterThan(0);
    const said: string[] = [];
    until(
      'it is fetched home',
      () => {
        const line = hud().word?.line;
        if (line === 'bike-where' && said.at(-1) !== line) said.push(line);
        return phase() === 'none';
      },
      BORROW_CONFIG.left.fetched + 10,
    );
    expect(said).toEqual(['bike-where']);
    expect(ask('loan')).toBe(0);
  });

  it('is waited for as long as the player is anywhere near it', () => {
    const { run, borrow, phase, goUpTheLane } = beside(HALL);
    borrow();
    goUpTheLane(3);
    run(1);
    run(DT, { jumpPressed: true });
    run(BORROW_CONFIG.left.fetched + 5);
    expect(phase()).toBe('has');
  });
});

describe('a borrowed bicycle on the ferry', () => {
  it('goes along, and is ridden on over there', () => {
    const { ferry } = NEIGHBORHOOD_PASTIMES;
    if (!ferry) throw new Error('There is no ferry');
    const area = createNeighborhood(createFakeAssets());
    const { x, z } = { x: ferry.village.foot.x + 2, z: ferry.village.foot.z - 1.6 };
    // One that stands at the landing, where somebody is about to say yes.
    const stand: BicycleStand = { ...standOf(area, HALL), x, z, y: area.world.terrainHeight(x, z) };
    const { hud, run, until, ask, read, towards } = playAlone(
      { x, z: z + 0.9, y: stand.y },
      { stands: [stand] },
    );
    run(0.2);
    expect(hud().prompt?.action).toBe('borrow');
    run(DT, { interactPressed: true });
    until('it is theirs', () => hud().riding, 5);
    const { board } = ferry.village;
    for (
      let step = 0;
      step < 300 && Math.hypot(read('x') - board.x, read('z') - board.z) > 2;
      step += 1
    )
      run(DT, towards(board.x, board.z));
    until('the ferry is there', () => hud().prompt?.action === 'ferry', 120);
    run(DT, { interactPressed: true });
    until('they are on board', () => ask('pastime') === 'ferry', 5);
    expect(hud().riding).toBe(false);
    until('they are over there', () => ask('pastime') !== 'ferry' && read('x') < x - 60, 90);
    expect(ask('loan.phase')).toBe('has');
    // It stands beside them, or carries them already.
    expect(Math.hypot(read('loan.x') - read('x'), read('loan.z') - read('z'))).toBeLessThan(
      BICYCLE_CONFIG.mountRange + 1,
    );
  });
});

/** Mượn xe by itself, before the village hall: the test says what is there. */
function byItself(there: { way: boolean; wet: boolean; seen: boolean }) {
  const { world, stands } = createNeighborhood(createFakeAssets());
  const stand = stands[HALL];
  if (!stand) throw new Error('No stand');
  const player = new PlayerController(world, { ...stand, z: stand.z + 1 });
  const ride = new RideSystem(world, { x: 0, z: 0, yaw: 0 }, player);
  const said: string[] = [];
  const soaked = vi.fn();
  const lender = {
    x: stand.x + 5,
    z: stand.z,
    voice: 'co',
    listen: vi.fn(),
    wave: vi.fn(),
  } as const;
  const borrowing = new Borrowing({
    ...{ stands: [stand], ride, player },
    room: { seat: null, open: false, riders: [] },
    lenderNear: () => lender,
    busy: () => false,
    seen: () => there.seen,
    wayHome: (...way) =>
      there.way ? wayHome(world, way[0], player.position, way[1], way[2]) : null,
    isWet: () => there.wet,
    random: () => 0,
    says: (_who, line) => said.push(line),
    acts: () => undefined,
    wheels: () => undefined,
    onWet: soaked,
  });
  const run = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) borrowing.step(DT);
  };
  borrowing.look(player.position);
  borrowing.ask();
  run(3);
  expect([ride.riding, borrowing.taken]).toEqual([true, 0]);
  /** They get off it so far up the lane. */
  const leaveAt = (meters: number): void => {
    ride.ridden?.standAt({ x: LANE.x, z: stand.z - meters, yaw: 0 });
    ride.borrowed?.mount();
    borrowing.step(DT);
    ride.dismount();
  };
  return { ride, player, borrowing, said, soaked, lender, run, leaveAt };
}

describe('one that stands just beside its place, with no way to it', () => {
  it('will do: they are thanked, and somebody puts it away as soon as nobody looks', () => {
    const there = { way: false, wet: false, seen: true };
    const { ride, borrowing, said, lender, run } = byItself(there);
    ride.dismount();
    run(3);
    expect(said).toEqual(['bike-ask', 'bike-yes', 'bike-thanks']);
    expect(lender.wave).toHaveBeenCalledTimes(2);
    expect(borrowing.taken).toBe(0);
    there.seen = false;
    run(DT);
    expect([borrowing.taken, ride.borrowed]).toEqual([null, null]);
  });
});

describe('one that is left where it does not belong', () => {
  it('earns one scolding in the water, however often they get off it there', () => {
    const { ride, soaked, run, leaveAt, borrowing } = byItself({
      way: true,
      wet: true,
      seen: true,
    });
    leaveAt(8);
    run(1);
    expect(soaked).toHaveBeenCalledTimes(1);
    expect(ride.mount()).toBe(true);
    run(DT);
    ride.dismount();
    run(1);
    expect(soaked).toHaveBeenCalledTimes(1);
    expect(borrowing.taken).toBe(0);
  });

  it('is asked after once, and fetched only when nobody sees either place', () => {
    const there = { way: true, wet: false, seen: true };
    const { player, borrowing, said, run, leaveAt } = byItself(there);
    leaveAt(8);
    run(DT);
    player.position.z -= BORROW_CONFIG.left.away + 1;
    run(BORROW_CONFIG.left.missed - 1);
    expect(said).not.toContain('bike-where');
    run(60);
    expect(said.filter((line) => line === 'bike-where')).toHaveLength(1);
    expect(borrowing.taken).toBe(0);
    there.seen = false;
    run(DT);
    expect(borrowing.taken).toBeNull();
  });
});
