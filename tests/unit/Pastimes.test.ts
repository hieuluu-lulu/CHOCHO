import { LANTERN_STEPS } from '../../src/data/fair';
import { MathUtils, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  BUFFALO_RIDE_CONFIG,
  CATCHES,
  DRUM_CONFIG,
  FERRY_CONFIG,
  FISHING_CONFIG,
  KITE_CONFIG,
  PASTIME_IDS,
  SEAT_CONFIG,
  type PastimeId,
} from '../../src/data/pastimes';
import { DINNER } from '../../src/data/appetite';
import { FEAST_CONFIG, FEAST_DISHES, GIFTS } from '../../src/data/feast';
import { RITES, WORSHIP_CONFIG } from '../../src/data/worship';
import { FURNISHING_IDS } from '../../src/data/furnishings';
import { PLOT_IDS } from '../../src/data/farm';
import { CROP_IDS } from '../../src/data/garden';
import { PUPPY_COATS, PUPPY_NAMES, PUPPY_TRICKS } from '../../src/data/puppy';
import { OUTFITS } from '../../src/data/outfits';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { CAKE_STEPS, WISHES } from '../../src/data/tet';
import { Feast } from '../../src/game/pastimes/Feast';
import type { Cargo } from '../../src/game/pastimes/Cargo';
import { Ferry } from '../../src/game/pastimes/Ferry';
import { Fishing } from '../../src/game/pastimes/Fishing';
import { KiteFlying } from '../../src/game/pastimes/KiteFlying';
import type { Pastime, PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { RicePlanting } from '../../src/game/pastimes/RicePlanting';
import { SchoolDrum } from '../../src/game/pastimes/SchoolDrum';
import { Worship } from '../../src/game/pastimes/Worship';
import { PastimeSystem } from '../../src/game/systems/PastimeSystem';
import { Purse } from '../../src/game/systems/Purse';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { stringsOf } from '../../src/ui/strings';
import { createRandom } from '../../src/utils/createRandom';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { DELIVERY_PLACES } from '../../src/game/world/neighborhood/workPlaces';
import { createNeighborhoodNav } from './neighborhoodMap';
import { trading } from './trading';

const DT = 1 / 60;
const STILL = { moveX: 0, moveY: 0, cameraYaw: 0 };

function raise(what: string): never {
  throw new Error(what);
}

/** Somebody who does things: stands where they are put, and can be made to run. */
class Somebody implements Performer {
  readonly position = new Vector3();
  facing = 0;
  horizontalSpeed = 0;
  carried = 0;

  constructor(x = 0, z = 0) {
    this.position.set(x, 0, z);
  }
  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, _velocity: Vector3, facing: number): void {
    this.placeAt(position, facing);
    this.carried += 1;
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

function listening() {
  const heard: PastimeEvent[] = [];
  const emit = (event: PastimeEvent): void => {
    heard.push(event);
  };
  const count = (event: PastimeEvent): number => heard.filter((each) => each === event).length;
  return { heard, emit, count };
}

const run = (pastime: Pastime, who: Performer, seconds: number, each?: () => void): void => {
  for (let step = 0; step < seconds / DT; step += 1) {
    pastime.update(DT, who, STILL);
    each?.();
  }
};

const FERRY = NEIGHBORHOOD_PASTIMES.ferry ?? raise('There is no ferry');

/** The ferry with a bicycle that remembers what is done with it. */
function atTheLanding({ tight = false, riding = false, bicycleX = 0 } = {}) {
  const { heard, emit, count } = listening();
  const bicycle = { position: new Vector3(FERRY.village.board.x, 0, 0) };
  bicycle.position.x += bicycleX;
  bicycle.position.z = FERRY.village.board.z;
  const done: string[] = [];
  const cargo: Cargo = {
    riding,
    bicycle,
    load: () => done.push('load'),
    carry: (position) => bicycle.position.copy(position),
    unload: () => done.push('unload'),
    lend: () => done.push('lend'),
  };
  const ferry = new Ferry(FERRY, cargo, { isTight: () => tight, emit });
  const passenger = new Somebody(FERRY.village.board.x, FERRY.village.board.z);
  return { ferry, passenger, heard, count, bicycle, done, placement: FERRY };
}

describe('the ferry', () => {
  it('takes the player and the bicycle over, and leaks the first time', () => {
    const { ferry, passenger, count, bicycle, done, placement } = atTheLanding();
    expect(ferry.distanceFrom(new Vector3(0, 0, 0))).toBe(Infinity);
    expect(ferry.distanceFrom(passenger.position)).toBeLessThan(1);
    expect([ferry.action, ferry.target]).toEqual(['ferry', 'islet']);
    ferry.interact(passenger);
    expect(done).toEqual(['load']);

    let [fullest, seconds] = [0, 0];
    const lines = new Set<string>();
    const underWay = (): boolean => ferry.active;
    while (underWay() && seconds < 90) {
      ferry.update(DT, passenger);
      seconds += DT;
      fullest = Math.max(fullest, ferry.water);
      lines.add(ferry.line);
      if (underWay()) expect(bicycle.position.distanceTo(passenger.position)).toBeLessThan(2.5);
      if (ferry.water > 0.35 && ferry.action === 'bail') ferry.interact(passenger);
    }
    // Whoever bails keeps it afloat without help.
    expect(count('bail')).toBeGreaterThan(3);
    expect(fullest).toBeLessThan(0.6);
    expect(seconds).toBeLessThan(30);
    expect([...lines]).toEqual(expect.arrayContaining(['leave', 'leak', 'arrive']));
    expect(lines).not.toContain('help');
    expect(count('done')).toBe(1);
    expect(done).toEqual(['load', 'unload']);
    const { ashore } = placement.islet;
    expect(passenger.position.x).toBeCloseTo(ashore.x);
    expect(passenger.position.z).toBeCloseTo(ashore.z);
    expect([ferry.side, ferry.target]).toEqual(['islet', 'village']);
  });

  it('never sinks: the ferryman lends a hand to whoever only looks on', () => {
    const { ferry, passenger, count } = atTheLanding();
    ferry.interact(passenger);
    let fullest = 0;
    const lines = new Set<string>();
    run(ferry, passenger, 60, () => {
      fullest = Math.max(fullest, ferry.water);
      lines.add(ferry.line);
    });
    expect(ferry.active).toBe(false);
    expect(ferry.side).toBe('islet');
    expect(fullest).toBeLessThanOrEqual(1);
    expect(lines).toContain('help');
    expect(count('done')).toBe(1);
  });

  it('is tight from then on, both ways, and leaves a bicycle that is far off', () => {
    const { ferry, passenger, done, count } = atTheLanding({ tight: true, bicycleX: 40 });
    ferry.interact(passenger);
    expect(ferry.gauge).toBeNull();
    const lines = new Set<string>();
    run(ferry, passenger, 34, () => {
      expect(ferry.water).toBe(0);
      if (ferry.active) lines.add(ferry.line);
    });
    expect([...lines]).toEqual(['board', 'leave', 'sail', 'arrive']);
    expect(ferry.side).toBe('islet');
    ferry.interact(passenger);
    run(ferry, passenger, 34);
    expect(ferry.side).toBe('village');
    // Coming home is no news.
    expect(count('done')).toBe(1);
    expect(done).toEqual([]);
  });

  it('puts whoever rode onto it back in the saddle, and moves without a jolt', () => {
    const { ferry, passenger, done } = atTheLanding({ riding: true, tight: true });
    ferry.interact(passenger);
    let last = passenger.position.clone();
    run(ferry, passenger, 30, () => {
      if (!ferry.active) return;
      expect(passenger.position.distanceTo(last)).toBeLessThan(FERRY_CONFIG.speed * DT * 1.6);
      last = passenger.position.clone();
    });
    expect(done).toEqual(['load', 'lend']);
  });

  it('is back at the village after a reset, wherever it was', () => {
    const { ferry, passenger } = atTheLanding();
    ferry.interact(passenger);
    run(ferry, passenger, 5);
    ferry.leave();
    expect(ferry.active).toBe(true);
    ferry.reset();
    expect([ferry.active, ferry.side, ferry.water]).toEqual([false, 'village', 0]);
  });
});

describe('fishing', () => {
  const SPOT = { x: 0, z: 0, yaw: 0, cast: 3, water: 0 };
  function withARod(seed = 3) {
    const { heard, emit, count } = listening();
    const creel = new Purse();
    const fishing = new Fishing([SPOT], createRandom(seed), creel, emit);
    const angler = new Somebody(0.3, 0.2);
    const until = (phase: string): void => {
      for (let step = 0; step < 20 / DT && fishing.phase !== phase; step += 1)
        fishing.update(DT, angler, STILL);
      expect(fishing.phase).toBe(phase);
    };
    return { fishing, creel, angler, heard, count, until };
  }

  it('catches something for whoever waits for the bite', () => {
    const { fishing, creel, angler, count, until } = withARod();
    expect(fishing.distanceFrom(angler.position, true)).toBe(Infinity);
    fishing.interact(angler);
    until('bite');
    expect(fishing.action).toBe('pull');
    fishing.interact(angler);
    expect(CATCHES.map(({ id }) => id)).toContain(fishing.landed);
    expect(fishing.line).toBe(`caught-${String(fishing.landed)}`);
    expect([count('done'), count('catch')]).toEqual([1, 1]);
    // Whatever it is that is worth something is in the creel now.
    expect(fishing.count).toBe(fishing.landed === 'sandal' ? 0 : 1);
    expect(creel.fish).toBe(fishing.count);
    // It can be cast again at once; and whoever does not feel like it just sits there.
    expect(fishing.action).toBe('cast');
    run(fishing, angler, FISHING_CONFIG.result + 9);
    expect([fishing.phase, fishing.line, fishing.action]).toEqual(['ready', 'ready', 'cast']);
    fishing.interact(angler);
    until('waiting');
  });

  it('puts back into the water what the creel has no room for', () => {
    const { fishing, creel, angler, until } = withARod();
    while (creel.keep('ro'));
    expect(fishing.count).toBe(fishing.total);
    const lines = new Set<string>();
    for (let turn = 0; turn < 6; turn += 1) {
      fishing.interact(angler);
      until('bite');
      fishing.interact(angler);
      lines.add(fishing.line);
      expect(fishing.landed).not.toBeNull();
      expect(fishing.count).toBe(fishing.total);
    }
    expect(lines).toContain('released');
    for (const line of lines) expect(['released', 'caught-sandal']).toContain(line);
  });

  it('loses it to a pull too early or too late', () => {
    const { fishing, angler, count, until } = withARod();
    fishing.interact(angler);
    until('nibble');
    fishing.interact(angler);
    expect(fishing.line).toBe('early');
    fishing.interact(angler);
    until('bite');
    run(fishing, angler, FISHING_CONFIG.bite + 0.05);
    expect(fishing.line).toBe('late');
    expect([count('miss'), count('done'), fishing.count]).toEqual([2, 0, 0]);
  });

  it('is done sitting on the stool, and is over for whoever wants to walk', () => {
    const { fishing, angler } = withARod();
    angler.facing = 2;
    fishing.interact(angler);
    expect(fishing.carries).toBe('angling');
    const push = { moveX: 0, moveY: 1, cameraYaw: 0 };
    // Down in a moment, and not up again because of the key that is still held from walking there.
    for (let step = 0; step < 1 / DT; step += 1) fishing.update(DT, angler, push);
    expect(fishing.active).toBe(true);
    expect(angler.position.toArray()).toEqual([0, SEAT_CONFIG.height, 0]);
    expect(angler.facing).toBeCloseTo(0);
    fishing.update(DT, angler, STILL);
    for (let step = 0; step < 0.4 / DT; step += 1) fishing.update(DT, angler, push);
    expect(fishing.active).toBe(false);
    expect(fishing.carries).toBeNull();
    // Up, and behind the stool.
    expect(angler.position.toArray()).toEqual([0, 0, SEAT_CONFIG.behind]);
  });

  it('has a stool at every place, on the boards there, and room to get up behind it', () => {
    const { world } = createNeighborhoodNav();
    const { radius, height } = PLAYER_CONFIG;
    for (const { x, z, yaw, floor = 0 } of NEIGHBORHOOD_PASTIMES.fishing) {
      const where = `${x.toFixed(1)}, ${z.toFixed(1)}`;
      expect(world.groundHeight(x, z, 0.1, floor + 0.3), where).toBeCloseTo(floor, 2);
      const { behind } = SEAT_CONFIG;
      const [bx, bz] = [x + Math.sin(yaw) * behind, z + Math.cos(yaw) * behind];
      expect(world.isCircleFree(bx, bz, radius, floor + 0.32, floor + height), where).toBe(true);
    }
  });
});

describe('flying a kite', () => {
  function withAKite() {
    const { emit, count } = listening();
    const kite = new KiteFlying([{ x: 0, z: 0 }], emit);
    const child = new Somebody(0.5, 0);
    kite.interact(child);
    return { kite, child, count };
  }

  it('goes up behind whoever runs, and stays there for whoever tugs in time', () => {
    const { kite, child, count } = withAKite();
    expect(kite.line).toBe('run');
    child.position.x = 6;
    child.horizontalSpeed = 5;
    run(kite, child, 5);
    child.horizontalSpeed = 0;
    expect(kite.count).toBeGreaterThan(KITE_CONFIG.windHeight);
    let since = 0;
    for (let step = 0; step < 60 / DT && count('done') === 0; step += 1) {
      kite.update(DT, child);
      since += DT;
      if (kite.line === 'tug' && since > 0.6) {
        kite.interact(child);
        since = 0;
      }
    }
    expect(count('done')).toBe(1);
    expect(kite.line).toBe('done');
    expect(kite.gauge).toBe(1);
  });

  it('comes down for whoever stands about, and is put back at its stand', () => {
    const { kite, child, count } = withAKite();
    expect(kite.action).toBe('stow');
    run(kite, child, 4);
    expect(kite.count).toBe(0);
    kite.interact(child);
    expect([kite.active, count('landed')]).toEqual([false, 1]);
    // And whoever runs off with it winds it in.
    kite.interact(child);
    child.position.x = KITE_CONFIG.leave + 1;
    kite.update(DT, child);
    expect(kite.active).toBe(false);
  });

  /** A kite well up in the wind, and whoever flies it far from the stand. */
  function highUp() {
    const flight = withAKite();
    flight.child.position.x = 12;
    flight.child.horizontalSpeed = 5;
    run(flight.kite, flight.child, 6);
    flight.child.horizontalSpeed = 0;
    expect(flight.kite.count).toBeGreaterThan(KITE_CONFIG.windHeight);
    return flight;
  }

  it('is wound in from anywhere, pull by pull, until it is back in the hand', () => {
    const { kite, child, count } = highUp();
    expect(kite.other).toBe('reel');
    const from = kite.count ?? 0;
    kite.interactOther();
    // Once is enough: the line comes in by itself.
    expect([kite.line, kite.other]).toEqual(['reel', null]);
    run(kite, child, 1);
    expect(kite.count).toBeLessThan(from - 4);
    expect(count('reel')).toBeGreaterThan(1);
    expect(count('landed')).toBe(0);
    run(kite, child, 8);
    expect([kite.active, count('landed')]).toEqual([false, 1]);
    expect(kite.other).toBeNull();
  });

  it('goes up again for whoever tugs at the line while it is being wound in', () => {
    const { kite, child, count } = highUp();
    kite.interactOther();
    run(kite, child, 0.5);
    const low = kite.count ?? 0;
    kite.interact(child);
    expect(kite.line).not.toBe('reel');
    expect(kite.other).toBe('reel');
    child.horizontalSpeed = 5;
    run(kite, child, 1.5);
    expect(kite.count).toBeGreaterThan(low);
    expect(count('landed')).toBe(0);
  });

  it('hangs in the sky ahead, not straight overhead, so that it can be seen', () => {
    const { kite, child } = highUp();
    run(kite, child, 4);
    const { x, y, z } = kite.position;
    const out = Math.hypot(x - child.position.x, z - child.position.z);
    expect(MathUtils.radToDeg(Math.atan2(y, out))).toBeLessThan(40);
  });
});

describe("the school's drum", () => {
  const beatFor = (gap: number) => {
    const { emit, count } = listening();
    const drum = new SchoolDrum(
      { skin: { x: 0, y: 1, z: 0 }, stand: { x: 0, z: 1, yaw: 0 } },
      emit,
    );
    const child = new Somebody(0, 1);
    const lines = new Set<string>();
    for (let beat = 0; beat < DRUM_CONFIG.beats; beat += 1) {
      drum.interact(child);
      lines.add(drum.line);
      run(drum, child, gap);
    }
    return { drum, count, lines, child };
  };

  it('calls to class with nine steady strokes', () => {
    const { count, lines, drum, child } = beatFor(0.6);
    expect(count('beat')).toBe(DRUM_CONFIG.beats);
    expect([count('done'), lines.has('hasty')]).toEqual([1, false]);
    // The next stroke begins another round.
    drum.interact(child);
    expect(drum.count).toBe(1);
  });

  it('does not count a drum roll, nor strokes that are too far apart', () => {
    const hasty = beatFor(0.2);
    expect([hasty.count('done'), hasty.lines.has('hasty')]).toEqual([0, true]);
    expect(beatFor(1.6).count('done')).toBe(0);
  });

  it('says what the pupils make of it, and swings when somebody else strikes it, too', () => {
    const placement = { skin: { x: 0, y: 1, z: 0 }, stand: { x: 0, z: 1, yaw: 0 } };
    const drum = new SchoolDrum(
      placement,
      () => undefined,
      () => 'out',
    );
    const child = new Somebody(0, 1);
    drum.sound();
    run(drum, child, 0.5);
    // It is not the player who beats it.
    expect([drum.sinceBeat < 0.6, drum.active, drum.count]).toEqual([true, false, 0]);
    for (let beat = 0; beat < DRUM_CONFIG.beats; beat += 1) {
      expect(drum.line).toBe('steady');
      drum.interact(child);
      run(drum, child, 0.6);
    }
    expect(drum.line).toBe('out');
  });
});

describe('planting rice', () => {
  it('fills the plot, handful by handful, for whoever walks all of it', () => {
    const { emit, count } = listening();
    const plot = { minX: 0, maxX: 5, minZ: 0, maxZ: 3.8 };
    const farmer = { x: -4, z: 1 };
    const { exchange } = trading({ sells: false });
    const paddy = new RicePlanting({ plot, farmer }, new Purse(), exchange, emit);
    expect(paddy.total).toBe(48);
    const child = new Somebody(-1, 1);
    paddy.update(DT, child, STILL);
    expect([paddy.attended, paddy.distanceFrom(child.position, false)]).toEqual([false, Infinity]);
    let strokes = 0;
    for (let z = 0.5; z < 3.8; z += 0.9) {
      for (let x = 0.5; x < 5; x += 0.9) {
        child.position.set(x, 0, z);
        for (let hand = 0; hand < 6; hand += 1) {
          run(paddy, child, 0.25);
          if (paddy.distanceFrom(child.position, false) === Infinity) break;
          paddy.interact(child);
          strokes += 1;
        }
      }
    }
    expect(paddy.count).toBe(paddy.total);
    expect([count('done'), paddy.line]).toEqual([1, 'done']);
    // It is a matter of a minute, not of an afternoon.
    expect(strokes).toBeLessThan(40);
    // What has been planted stays, also after a respawn.
    paddy.reset();
    expect(paddy.isPlanted(0)).toBe(true);
  });
});

describe('one thing at a time', () => {
  it('offers the nearest, and lets only what was begun go on', () => {
    const { emit } = listening();
    const near = new Fishing(
      [{ x: 0, z: 0, yaw: 0, cast: 3, water: 0 }],
      () => 0.5,
      new Purse(),
      emit,
    );
    const far = new KiteFlying([{ x: 1.5, z: 0 }], emit);
    const system = new PastimeSystem([far, near]);
    const child = new Somebody(0.2, 0);
    expect(system.look(child.position, false)).toBeCloseTo(0.2);
    expect([system.action, system.target, system.active]).toEqual(['cast', 'rod', false]);
    expect(system.view).toBeNull();
    system.interact(child);
    expect([near.active, far.active, system.active]).toEqual([true, false, true]);
    child.position.x = 0.9;
    system.look(child.position, false);
    system.update(DT, child, STILL);
    expect(system.view?.id).toBe('fishing');
    // The same object for as long as nothing changes.
    expect(system.view).toBe(system.view);
    system.leave();
    expect([system.active, system.view]).toEqual([false, null]);
    // From the saddle there is nothing of this to do.
    expect(system.look(child.position, true)).toBe(Infinity);
  });
});

describe('the feast', () => {
  const { feast: stools } = NEIGHBORHOOD_PASTIMES;
  const atTheTable = (index = 0) => {
    const { emit, count } = listening();
    const feast = new Feast(stools, emit);
    const stool = stools[index] ?? raise('There is no stool');
    const guest = new Somebody(stool.x, stool.z);
    return { feast, stool, guest, count };
  };

  it('has room for a guest: free stools, and free ground behind them', () => {
    const { world } = createNeighborhoodNav();
    expect(stools.length).toBeGreaterThan(1);
    for (const { x, z, yaw, floor = 0, table } of stools) {
      expect(world.groundHeight(x, z, 0.1, floor + 0.3)).toBeCloseTo(floor, 1);
      const back = SEAT_CONFIG.behind;
      const [bx, bz] = [x + Math.sin(yaw) * back, z + Math.cos(yaw) * back];
      expect(world.isCircleFree(bx, bz, PLAYER_CONFIG.radius, floor + 0.05, floor + 1.4)).toBe(
        true,
      );
      // The table is straight ahead.
      expect(Math.atan2(-(table.x - x), -(table.z - z))).toBeCloseTo(
        Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      );
      for (const { people } of NEIGHBORHOOD_FOLK)
        for (const person of people)
          expect(Math.hypot(person.x - x, person.z - z)).toBeGreaterThan(0.8);
    }
  });

  it('fills the bowl again and again, until every dish has been tasted', () => {
    const { feast, stool, guest, count } = atTheTable();
    expect(feast.distanceFrom(guest.position, true)).toBe(Infinity);
    expect(feast.action).toBe('feast');
    feast.interact(guest);
    expect([feast.active, feast.carries, feast.line]).toEqual([true, 'dining', 'welcome']);
    const [dishes, lines] = [new Set<string>(), new Set<string>()];
    let seconds = 0;
    while (feast.phase !== 'full' && seconds < 60) {
      feast.update(DT, guest, STILL);
      seconds += DT;
      lines.add(feast.line);
      if (feast.action === 'eat') {
        dishes.add(feast.dish);
        feast.interact(guest);
      }
    }
    expect([...dishes]).toEqual([...FEAST_DISHES]);
    expect([...lines]).toEqual(expect.arrayContaining(['welcome', 'more', ...FEAST_DISHES]));
    expect([feast.count, feast.total]).toEqual([FEAST_DISHES.length, FEAST_DISHES.length]);
    expect(count('serve')).toBe(FEAST_DISHES.length);
    expect(count('eat')).toBe(FEAST_DISHES.length * FEAST_CONFIG.bites);
    expect(count('done')).toBe(1);
    // It takes a while, but nobody has to sit there forever.
    expect(seconds).toBeGreaterThan(8);
    expect(seconds).toBeLessThan(25);
    expect(guest.position.y).toBeCloseTo((stool.floor ?? 0) + SEAT_CONFIG.height);
    // One more helping is always possible, and changes nothing.
    feast.interact(guest);
    run(feast, guest, 3);
    expect(feast.phase).toBe('eating');
    expect([feast.count, count('done')]).toEqual([FEAST_DISHES.length, 1]);
  });

  it('lets nobody gulp, and lets them go when they want to walk', () => {
    const { feast, stool, guest, count } = atTheTable(1);
    feast.interact(guest);
    run(feast, guest, 2);
    for (let press = 0; press < 5; press += 1) feast.interact(guest);
    expect(count('eat')).toBe(1);
    for (let step = 0; step < 0.4 / DT; step += 1) feast.update(DT, guest, { ...STILL, moveY: 1 });
    expect([feast.active, feast.carries]).toEqual([false, null]);
    expect(guest.position.y).toBeCloseTo(stool.floor ?? 0);
    // Whoever comes back begins anew.
    feast.interact(guest);
    expect([feast.count, feast.line]).toEqual([0, 'welcome']);
  });
});

describe('at the pagoda', () => {
  const { worship: places } = NEIGHBORHOOD_PASTIMES;
  const at = (rite: (typeof RITES)[number]) =>
    places.find((place) => place.rite === rite) ?? raise(`There is no place for ${rite}`);
  const visit = () => {
    const { emit, heard, count } = listening();
    const pagoda = new Worship(places, emit);
    const visitor = new Somebody(0, 0);
    const goTo = (rite: (typeof RITES)[number]) => {
      const { x, z, floor = 0 } = at(rite);
      visitor.position.set(x, floor, z);
      expect(pagoda.distanceFrom(visitor.position, false), rite).toBeCloseTo(0);
    };
    return { pagoda, visitor, goTo, heard, count };
  };

  it('has a place for every rite, in front of what it is for, and left free by the others', () => {
    const { world } = createNeighborhoodNav();
    expect(places.map(({ rite }) => rite)).toEqual([...RITES]);
    for (const { rite, x, z, yaw, floor = 0, focus } of places) {
      expect(world.groundHeight(x, z, 0.1, floor + 0.3), rite).toBeCloseTo(floor, 1);
      const free = world.isCircleFree(x, z, PLAYER_CONFIG.radius, floor + 0.05, floor + 1.4);
      expect(free, rite).toBe(true);
      const [ahead, aside] = [-Math.sin(yaw), -Math.cos(yaw)];
      const [dx, dz] = [focus.x - x, focus.z - z];
      expect((dx * ahead + dz * aside) / Math.hypot(dx, dz), rite).toBeCloseTo(1);
      for (const { people } of NEIGHBORHOOD_FOLK)
        for (const person of people)
          expect(Math.hypot(person.x - x, person.z - z), rite).toBeGreaterThan(0.8);
    }
  });

  it('lets incense be lit, bows three times with it, and puts it into the burner', () => {
    const { pagoda, visitor, goTo, heard } = visit();
    goTo('incense');
    expect([pagoda.action, pagoda.target, pagoda.attended]).toEqual(['incense', 'incense', false]);
    pagoda.interact(visitor);
    const [lines, postures] = [new Set<string>(), new Set<string | null>()];
    let [bows, deep] = [0, false];
    run(pagoda, visitor, 8, () => {
      if (!pagoda.active) return;
      lines.add(pagoda.line);
      postures.add(pagoda.carries);
      const bent = pagoda.gesture > 0.5;
      if (bent && !deep) bows += 1;
      deep = bent;
      expect(pagoda.action).toBeNull();
    });
    expect([...lines]).toEqual(['lighting', 'greeting', 'planting']);
    expect([...postures]).toEqual(['praying', 'reaching']);
    expect(bows).toBe(WORSHIP_CONFIG.bows);
    expect(heard).toEqual(['light', 'shake', 'burn']);
    expect([pagoda.active, pagoda.has('incense'), pagoda.count]).toEqual([false, true, 1]);
    // What is left is told for as long as they are near.
    run(pagoda, visitor, 0.1);
    expect([pagoda.attended, pagoda.line]).toEqual([true, 'next-prayer']);
    visitor.position.set(0, 0, 0);
    run(pagoda, visitor, 0.1);
    expect(pagoda.attended).toBe(false);
  });

  it('is a visit once all three are done, in any order, and only once', () => {
    const { pagoda, visitor, goTo, count } = visit();
    goTo('offering');
    pagoda.interact(visitor);
    let highest = 0;
    run(pagoda, visitor, 4, () => {
      highest = Math.max(highest, pagoda.gesture);
    });
    expect(highest).toBeCloseTo(1);
    expect([count('raise'), count('offer'), pagoda.has('offering')]).toEqual([1, 1, true]);

    const pray = (): void => {
      goTo('prayer');
      expect(pagoda.action).toBe('kneel');
      pagoda.interact(visitor);
      for (let bow = 1; bow <= WORSHIP_CONFIG.bows; bow += 1) {
        run(pagoda, visitor, WORSHIP_CONFIG.prostrate + 0.1);
        // One takes one's time: nothing goes on until the player bows.
        expect([pagoda.line, pagoda.action]).toEqual(['upright', 'bow']);
        expect(pagoda.gauge).toBeCloseTo((bow - 1) / WORSHIP_CONFIG.bows);
        pagoda.interact(visitor);
        expect(pagoda.line).toBe('bowing');
        // Pressing again changes nothing.
        pagoda.interact(visitor);
      }
      run(pagoda, visitor, 4);
      expect(pagoda.active).toBe(false);
    };
    pray();
    expect([count('bow'), count('done'), pagoda.count]).toEqual([3, 0, 2]);
    goTo('incense');
    pagoda.interact(visitor);
    run(pagoda, visitor, 8);
    expect([count('done'), pagoda.count, pagoda.line]).toEqual([1, 3, 'blessed']);
    pray();
    expect([count('bow'), count('done'), pagoda.count]).toEqual([6, 1, 3]);
    pagoda.reset();
    expect([pagoda.count, pagoda.attended]).toEqual([0, false]);
  });

  it('holds nobody: whoever walks gets up, and nothing is counted', () => {
    const { pagoda, visitor, goTo, count } = visit();
    goTo('prayer');
    pagoda.interact(visitor);
    run(pagoda, visitor, 2);
    for (let step = 0; step < 0.4 / DT; step += 1)
      pagoda.update(DT, visitor, { ...STILL, moveY: 1 });
    expect([pagoda.active, pagoda.carries, pagoda.count, count('done')]).toEqual([
      false,
      null,
      0,
      0,
    ]);
    expect(visitor.position.y).toBeCloseTo(at('prayer').floor ?? 0);
    // From the saddle there is nothing to be done, nor from the garden behind the wall.
    expect(pagoda.distanceFrom(visitor.position, true)).toBe(Infinity);
  });
});

/** Whoever a line is about may be called this. */
const LONGEST_NAME = PUPPY_NAMES.reduce(
  (longest, { name }) => (name.length > longest.length ? name : longest),
  '',
);

describe('what is said of it', () => {
  it.each(['vi', 'en'] as const)('has words for every line, in %s', (language) => {
    const { about, ways } = stringsOf(language).play.pastimes;
    const lines: Record<PastimeId, string[]> = {
      'stock-shop': [
        ...['deal', 'chicken', 'duck', 'pig', 'full', 'packed', 'apart', 'poor', 'bought'],
        'given',
      ],
      yard: [
        ...['look', 'nest', 'sty', 'abed', 'carried', 'uncage', 'fed', 'bucket', 'empty', 'bait'],
        ...['lured', 'left', 'eggs', 'full', 'brood', 'wash', 'washed', 'scratch', 'caged'],
        ...['fled', 'led', 'late', 'strayed', 'home', 'helped'],
      ],
      flock: ['drive', 'home'],
      runaway: [
        ...['out', 'tired', 'slipped', 'missed', 'held', 'lured', 'caught', 'penned', 'bored'],
      ],
      heist: [
        ...['called', 'waiting', 'ready', 'sneak', 'inYard', 'carry', 'handsFull', 'listening'],
        ...['suspect', 'chased', 'bitten', 'lure', 'lured', 'tooMuch', 'bolted', 'watch', 'warn'],
        ...['whistled', 'gotOne', 'spotted', 'warned', 'dropped', 'brought', 'nextRound'],
        ...['comeBack', 'full', 'timeUp', 'brokenOff'],
      ],
      ferry: [
        ...['away', 'called', 'coming', 'board', 'asleep', 'closed'],
        ...['leave', 'leak', 'flood', 'help', 'sail', 'arrive'],
        ...['storm', 'race', 'clearing'],
      ],
      lift: [
        ...['wait', 'called', 'near', 'comes', 'there', 'board'],
        ...['leave', 'sail', 'yield', 'swift', 'arrive', 'night', 'storm'],
      ],
      fishing: [
        ...['ready', 'flying', 'waiting', 'nibble', 'bite', 'early', 'late', 'released'],
        ...CATCHES.map(({ id }) => `caught-${id}`),
      ],
      kite: ['run', 'tug', 'climb', 'high', 'done', 'reel'],
      drum: ['steady', 'hasty', 'done', 'out', 'in'],
      planting: ['start', 'row', 'done', 'deal', 'paid'],
      buffalo: ['sit', 'walk', 'tune'],
      football: [
        ...['ready', 'play', 'ours', 'theirs', 'saved', 'post', 'out', 'won', 'lost'],
        ...['called', 'waiting', 'queued', 'attackNorth', 'attackSouth', 'support', 'draw'],
        ...['scoredFor', 'scoredAgainst', 'ownGoal', 'matchWon', 'matchLost'],
      ],
      gift: [...GIFTS, 'raising', 'placing', 'bowing', 'thanks'],
      shop: [...GIFTS, 'deal', 'thanks', 'ask'],
      trade: ['weigh', 'sold'],
      tea: ['deal', 'start', 'pick', 'bare', 'full', 'weigh', 'paid'],
      delivery: [
        ...['deal', 'late', 'dented', 'tipped', 'paid'],
        ...DELIVERY_PLACES.customers.map(({ id }) => id),
      ],
      'swim-ring': ['deal', 'lent', 'float', 'back'],
      feast: ['welcome', 'laden', 'empty-handed', 'more', 'full', ...FEAST_DISHES],
      worship: [
        ...['lighting', 'greeting', 'planting', 'kneeling', 'upright', 'bowing', 'rising'],
        ...['raising', 'placing', 'blessed', ...RITES.map((rite) => `next-${rite}`)],
      ],
      sleep: ['down', 'wait', 'rest', 'sleep', 'nap'],
      wardrobe: ['only', ...OUTFITS.map(({ id }) => id)],
      furnish: ['bare', 'bought', 'short', ...FURNISHING_IDS],
      garden: [...['bare', 'thirsty', 'tomorrow', 'later', 'ripe', 'short', 'full'], ...CROP_IDS],
      produce: ['weigh', 'sold'],
      raid: [
        ...['called', 'waiting', 'dozing', 'shutEyes', 'sneak', 'carry', 'handsFull'],
        ...['watched', 'suspect', 'chased', 'diversion', 'sorry', 'backToBasket', 'dropped'],
        ...['gotOne', 'guard', 'nabbed', 'nextRound', 'comeBack', 'full', 'timeUp'],
        ...['raided', 'kept', 'brokenOff'],
      ],
      tug: [
        ...['called', 'waiting', 'ready', 'pull', 'ahead', 'behind', 'nextRound'],
        ...['won', 'lost', 'draw', 'brokenOff'],
      ],
      race: [
        ...['called', 'waiting', 'full', 'nextRound', 'storm', 'ready', 'row', 'ahead', 'behind'],
        ...['turn', 'sprint', 'won', 'lost', 'draw', 'brokenOff'],
      ],
      bikes: [
        ...['called', 'waiting', 'choosing', 'rolling', 'steady', 'early', 'pushed', 'race'],
        ...['draft', 'puffed', 'lost', 'sprint', 'giveUp', 'home', 'nextRace'],
        ...['first', 'podium', 'cheered', 'again', 'called-off'],
      ],
      choi: [
        ...['called', 'waiting', 'full', 'ready', 'listen', 'mine', 'flag', 'early', 'wrong'],
        ...['theirs', 'nobody', 'missed', 'last', 'late', 'nextRound', 'won', 'lost'],
        'brokenOff',
      ],
      lantern: [
        'choosing',
        ...LANTERN_STEPS,
        'made',
        'soon',
        'join',
        'walking',
        'walked',
        'without',
      ],
      wish: ['bow', ...Array.from({ length: WISHES }, (_, index) => `told-${String(index + 1)}`)],
      cake: [...CAKE_STEPS, 'boil', 'made'],
      lion: ['hold', 'bows', 'thanks', 'broke'],
      sorry: ['sorry'],
      farm: [
        ...['wild', 'tomorrow', 'later', 'full'],
        ...PLOT_IDS.flatMap((plot) =>
          ['wild', 'dug', 'thirsty', 'ripe', 'in'].map((state) => `${plot}-${state}`),
        ),
      ],
      meal: ['welcome', 'more', 'full', ...DINNER.dishes],
      visit: ['visit'],
      herd: ['warning', 'charge', 'outrun', 'safe', 'tired', 'tossed'],
      sweep: ['sweep', 'done', 'strayed'],
      hat: ['chase', 'bring', 'back', 'gone'],
      oranges: ['gather', 'bring', 'back', 'gone'],
      tofu: ['call', 'wait', 'eat', 'eaten', 'poor'],
      cat: ['pet', 'purr'],
      hens: ['strew', 'peck'],
      rescue: ['pull'],
      litter: ['litter', 'name', ...PUPPY_COATS],
      puppy: [
        ...[
          'hungry',
          'grew',
          'full',
          'fed',
          'unfed',
          'pet',
          'petted',
          'stay',
          'stays',
          'come',
          'comes',
          'rename',
          'renamed',
        ],
        ...['puzzled', 'learned', 'good', ...PUPPY_TRICKS.map(({ id }) => id)],
      ],
      mandarin: [
        ...['first', 'second', 'third', 'yours', 'theirs', 'sowing', 'watching', 'refill'],
        ...['took', 'tookMandarin', 'lost', 'lostMandarin', 'won', 'beaten', 'even'],
        ...['alone', 'sleepy'],
      ],
      hide: [
        ...['called', 'waiting', 'counting', 'dressUp', 'blendIn', 'seek', 'wrong', 'spotted'],
        ...['hidden', 'watched', 'suspect', 'seenThrough', 'caught', 'help', 'nextRound'],
        ...['comeBack', 'allFound', 'timeUp', 'gotAway', 'gotCaught', 'brokenOff'],
      ],
    };
    for (const id of PASTIME_IDS) {
      expect(Object.keys(about[id].lines).sort(), id).toEqual([...lines[id]].sort());
      for (const line of Object.values(about[id].lines)) {
        expect(line.length).toBeGreaterThan(4);
        expect(line.replaceAll('{name}', LONGEST_NAME).length).toBeLessThanOrEqual(80);
      }
    }
    expect(Object.keys(ways).sort()).toEqual([
      ...['ferry-islet', 'ferry-village', 'islet', 'north', 'over', 'south', 'village'],
    ]);
  });

  it('is a ride long enough for a tune', () => {
    expect(BUFFALO_RIDE_CONFIG.enough).toBeGreaterThan(BUFFALO_RIDE_CONFIG.tune / 2);
  });
});
