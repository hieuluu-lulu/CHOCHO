import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  BUFFALO_RIDE_CONFIG,
  CATCHES,
  DRUM_CONFIG,
  FERRY_CONFIG,
  FISHING_CONFIG,
  KITE_CONFIG,
  PASTIME_IDS,
  type PastimeId,
} from '../../src/data/pastimes';
import { Ferry, type Cargo } from '../../src/game/pastimes/Ferry';
import { Fishing } from '../../src/game/pastimes/Fishing';
import { KiteFlying } from '../../src/game/pastimes/KiteFlying';
import type { Pastime, PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { RicePlanting } from '../../src/game/pastimes/RicePlanting';
import { SchoolDrum } from '../../src/game/pastimes/SchoolDrum';
import { PastimeSystem } from '../../src/game/systems/PastimeSystem';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { stringsOf } from '../../src/ui/strings';
import { createRandom } from '../../src/utils/createRandom';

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
  const ferry = new Ferry(FERRY, cargo, () => tight, emit);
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
    run(ferry, passenger, 30, () => {
      expect(ferry.water).toBe(0);
      if (ferry.active) lines.add(ferry.line);
    });
    expect([...lines]).toEqual(['leave', 'sail', 'arrive']);
    expect(ferry.side).toBe('islet');
    ferry.interact(passenger);
    run(ferry, passenger, 30);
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
    const fishing = new Fishing([SPOT], createRandom(seed), emit);
    const angler = new Somebody(0.3, 0.2);
    const until = (phase: string): void => {
      for (let step = 0; step < 20 / DT && fishing.phase !== phase; step += 1)
        fishing.update(DT, angler);
      expect(fishing.phase).toBe(phase);
    };
    return { fishing, angler, heard, count, until };
  }

  it('catches something for whoever waits for the bite', () => {
    const { fishing, angler, count, until } = withARod();
    expect(fishing.distanceFrom(angler.position, true)).toBe(Infinity);
    fishing.interact(angler);
    until('bite');
    expect(fishing.action).toBe('pull');
    fishing.interact(angler);
    expect(CATCHES.map(({ id }) => id)).toContain(fishing.landed);
    expect(fishing.line).toBe(`caught-${String(fishing.landed)}`);
    expect([fishing.count, count('done'), count('catch')]).toEqual([1, 1, 1]);
    // It can be cast again at once, and after a while the rod is put away.
    expect(fishing.action).toBe('cast');
    run(fishing, angler, FISHING_CONFIG.result + 0.1);
    expect(fishing.active).toBe(false);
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

  it('is over for whoever walks away', () => {
    const { fishing, angler } = withARod();
    fishing.interact(angler);
    angler.position.x += 2;
    fishing.update(DT, angler);
    expect(fishing.active).toBe(false);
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
});

describe('planting rice', () => {
  it('fills the plot, handful by handful, for whoever walks all of it', () => {
    const { emit, count } = listening();
    const plot = { minX: 0, maxX: 5, minZ: 0, maxZ: 3.8 };
    const paddy = new RicePlanting(plot, emit);
    expect(paddy.total).toBe(48);
    const child = new Somebody(-1, 1);
    paddy.update(DT, child);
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
    const near = new Fishing([{ x: 0, z: 0, yaw: 0, cast: 3, water: 0 }], () => 0.5, emit);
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

describe('what is said of it', () => {
  it.each(['vi', 'en'] as const)('has words for every line, in %s', (language) => {
    const { about, ways } = stringsOf(language).play.pastimes;
    const lines: Record<PastimeId, string[]> = {
      ferry: ['leave', 'leak', 'flood', 'help', 'sail', 'arrive'],
      fishing: [
        ...['flying', 'waiting', 'nibble', 'bite', 'early', 'late'],
        ...CATCHES.map(({ id }) => `caught-${id}`),
      ],
      kite: ['run', 'tug', 'climb', 'high', 'done'],
      drum: ['steady', 'hasty', 'done'],
      planting: ['start', 'row', 'done'],
      buffalo: ['sit', 'walk', 'tune'],
    };
    for (const id of PASTIME_IDS) {
      expect(Object.keys(about[id].lines).sort(), id).toEqual([...lines[id]].sort());
      for (const line of Object.values(about[id].lines)) {
        expect(line.length).toBeGreaterThan(4);
        expect(line.length).toBeLessThanOrEqual(80);
      }
    }
    expect(Object.keys(ways).sort()).toEqual(['islet', 'village']);
  });

  it('is a ride long enough for a tune', () => {
    expect(BUFFALO_RIDE_CONFIG.enough).toBeGreaterThan(BUFFALO_RIDE_CONFIG.tune / 2);
  });
});
