import { describe, expect, it } from 'vitest';
import { PIG_DOINGS, STOCK_CONFIG, type Growth } from '../../src/data/livestock';
import type { AnimalCall } from '../../src/game/entities/Fauna/AnimalBody';
import { LoosePig, type ToldPig } from '../../src/game/entities/Livestock/LoosePig';
import type { Spot } from '../../src/game/navigation/Spot';
import { Homing } from '../../src/game/pastimes/stock/Homing';
import type { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { createRandom } from '../../src/utils/createRandom';
import { DT, flatWorld, PLACE, someone, wall, type Someone } from './livestock-yard';

const { bounds, door, gate, pan, sty } = PLACE;
const { grab } = STOCK_CONFIG.escape;
const world = flatWorld();
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

function raise(seed: number, ground: CollisionWorld = world) {
  const calls: AnimalCall[] = [];
  const soiled: number[] = [];
  const pig = new LoosePig({
    ...{ place: PLACE, world: ground, random: createRandom(seed) },
    call: (call) => {
      calls.push(call);
    },
    soil: (slot) => {
      soiled.push(slot);
    },
  });
  return { pig, calls, soiled };
}

const awayFrom = ({ body }: LoosePig, { x, z }: Spot): number => body.distanceTo(x, z);
const moved = ({ body }: LoosePig): number =>
  Math.hypot(body.x - body.previousX, body.y - body.previousY, body.z - body.previousZ);

/** One step towards something, up to `near`. */
function walk(me: Someone, to: Spot, speed: number, near = 0): void {
  const [dx, dz] = [to.x - me.x, to.z - me.z];
  const away = Math.max(Math.hypot(dx, dz), 1e-3);
  const step = Math.min(speed * DT, Math.max(away - near, 0));
  me.x += (dx / away) * step;
  me.z += (dz / away) * step;
  me.facing = Math.atan2(-dx, -dz);
  me.speed = step / DT;
}

/** So many people run after it and throw themselves at it. Returns how long it takes them. */
function chase(seed: number, many: number): number {
  const { pig } = raise(seed);
  const people = Array.from({ length: many }, (_, index) =>
    someone(door.x + index * 0.6, door.z - index),
  );
  const up = people.map(() => 0);
  pig.breakOut(0, 'half');
  for (let time = 0; time < 90; time += DT) {
    for (const [index, me] of people.entries()) {
      me.speed = 0;
      if (time < (up[index] ?? 0)) continue;
      walk(me, pig.body, 4, 0.3);
      if (awayFrom(pig, me) > grab * 0.85 || pig.doing === 'slips') continue;
      if (pig.grab(me) === 'held') return time;
      up[index] = time + STOCK_CONFIG.chase.flight + STOCK_CONFIG.chase.sprawl;
    }
    pig.step(DT, people);
  }
  return Infinity;
}
const middle = (numbers: readonly number[]): number =>
  numbers.toSorted((one, other) => one - other)[Math.floor(numbers.length / 2)] ?? 0;

describe('a pig that has broken out', () => {
  it('gets out by the gap at a gallop, and is all over the yard', () => {
    const { pig, calls } = raise(1);
    pig.breakOut(1, 'grown');
    expect(calls).toEqual(['squeal']);
    expect([pig.slot, pig.growth, pig.doing]).toEqual([1, 'grown', 'bolts']);
    const me = someone(door.x, door.z);
    const { minX, maxX, minZ, maxZ } = sty.floor;
    let [isOut, most, far] = [false, 0, 0];
    for (let time = 0; time < 40; time += DT) {
      walk(me, pig.body, 3.4, 0.6);
      pig.step(DT, [me]);
      const { x, z } = pig.body;
      most = Math.max(most, moved(pig));
      const isInSty = x > minX && x < maxX && z > minZ && z < maxZ;
      if (isOut) expect(isInSty).toBe(false);
      isOut ||= !isInSty && time > 1;
      expect(x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ).toBe(true);
      far = Math.max(far, awayFrom(pig, sty.gap));
    }
    expect(isOut).toBe(true);
    expect(far).toBeGreaterThan(4);
    expect(most).toBeLessThan(0.12);
  });

  it('is caught by somebody who keeps at it, and sooner by two of them', () => {
    const alone = SEEDS.map((seed) => chase(seed, 1));
    const together = SEEDS.map((seed) => chase(seed, 2));
    expect(Math.max(...alone, ...together)).toBeLessThan(30);
    expect(middle(alone)).toBeGreaterThan(7);
    expect(middle(alone)).toBeLessThan(25);
    expect(middle(together)).toBeLessThan(middle(alone) * 0.9);
    // The same pig does the same in every window.
    expect(chase(4, 1)).toBe(alone[3]);
  });

  it('gets away from somebody who just stands there', () => {
    const { pig } = raise(3);
    pig.breakOut(0, 'half');
    const me = someone(pan.x + 1, pan.z);
    let near = 0;
    for (let time = 0; time < 60; time += DT) {
      pig.step(DT, [me]);
      if (awayFrom(pig, me) < grab) near += DT;
    }
    expect(near).toBeLessThan(3);
    expect(pig.grab({ x: pig.body.x + grab * 1.2, z: pig.body.z })).toBe('missed');
  });

  it('left alone it gets its breath back, roots, and finds the mud', () => {
    const { pig, soiled } = raise(2);
    pig.breakOut(1, 'grown');
    const seen = new Set<string>();
    let most = 0;
    for (let time = 0; time < 120; time += DT) {
      pig.step(DT, []);
      seen.add(pig.doing);
      most = Math.max(most, pig.tired);
    }
    for (const doing of ['roots', 'walks', 'wallows']) expect(seen).toContain(doing);
    expect(pig.tired).toBeLessThan(most);
    expect(pig.body.mud).toBeGreaterThan(0.9);
    expect(soiled).toEqual([1]);
  });

  it('lies in the arms of whoever has it, and wriggles out of them, still tired', () => {
    const { pig } = raise(1);
    pig.breakOut(0, 'half');
    const me = someone(door.x, door.z);
    let got = '';
    for (let time = 0; time < 60 && got !== 'held'; time += DT) {
      walk(me, pig.body, 4, 0.3);
      pig.step(DT, [me]);
      if (awayFrom(pig, me) < grab && Math.round(time / DT) % 130 === 0) got = pig.grab(me);
    }
    expect(got).toBe('held');
    for (let step = 0; step < 180; step += 1) {
      walk(me, sty.gap, 1.3, 0.8);
      pig.step(DT, [me]);
      expect(pig.doing).toBe('held');
      if (step > 30) expect(awayFrom(pig, me)).toBeLessThan(0.45);
    }
    expect(pig.body.y).toBeGreaterThan(0.25);
    expect(pig.grab(me)).toBe('missed');
    const { tired } = pig;
    expect(tired).toBeGreaterThan(0.3);
    pig.follow(null);
    expect(pig.doing).toBe('slips');
    for (let step = 0; step < 60; step += 1) pig.step(DT, [me]);
    expect(pig.tired).toBeGreaterThanOrEqual(tired);
    expect(awayFrom(pig, me)).toBeGreaterThan(0.9);
    expect(pig.body.y).toBeLessThan(0.05);
    pig.home();
    expect([pig.slot, pig.doing, pig.tired]).toEqual([null, 'stands', 0]);
  });
});

describe('a pig on a rope', () => {
  /** Out by the gate, up a lane and down the next, between walls. */
  const LANES = flatWorld(
    [
      wall(gate.x - 5.5, gate.z + 1.5, 0.15, 11),
      wall(gate.x - 8, gate.z + 15.5, 7, 0.15),
      wall(gate.x - 13.5, gate.z + 0.5, 0.15, 7),
    ],
    true,
  );
  const WAY: readonly Spot[] = [
    { x: sty.stand.x, z: sty.gap.z },
    { x: gate.x + 1.2, z: gate.z },
    { x: gate.x - 2.6, z: gate.z },
    { x: gate.x - 2.6, z: gate.z + 14 },
    { x: gate.x - 9, z: gate.z + 14 },
    { x: gate.x - 9, z: gate.z - 9 },
    { x: gate.x - 22, z: gate.z - 9 },
  ];

  /** Somebody goes that way with it at their heels, and slower while the rope is tight. */
  function lead(seed: number, growth: Growth = 'grown', corners = WAY.length) {
    const { pig } = raise(seed, LANES);
    const me = someone(WAY[0]?.x ?? 0, WAY[0]?.z ?? 0);
    pig.takeOut(1, growth);
    pig.follow(me);
    const [aways, steps]: [number[], number[]] = [[], []];
    let inWalls = 0;
    let time = 0;
    for (const corner of WAY.slice(1, corners))
      for (; Math.hypot(corner.x - me.x, corner.z - me.z) > 0.05 && time < 200; time += DT) {
        walk(me, corner, awayFrom(pig, me) > 2.5 ? 0.5 : 2.2);
        pig.step(DT, []);
        const { x, z } = pig.body;
        if (time > 3) aways.push(awayFrom(pig, me));
        steps.push(moved(pig));
        if (time > 3 && !LANES.isCircleFree(x, z, 0.12, 0.3, 0.6)) inWalls += 1;
      }
    return { pig, me, aways, steps, inWalls, time };
  }

  it.each([1, 2, 3])(
    'goes the whole long way round the corners, and never stands in a wall (%i)',
    (seed) => {
      const { pig, me, aways, steps, inWalls, time } = lead(seed);
      expect(time).toBeLessThan(80);
      expect(awayFrom(pig, me)).toBeLessThan(3.4);
      expect(pig.doing).toBe('led');
      expect(Math.max(...aways)).toBeLessThan(3.6);
      expect(middle(aways)).toBeLessThan(2.2);
      expect(Math.max(...steps)).toBeLessThan(0.1);
      expect(inWalls).toBe(0);
    },
  );

  it.each([3, 4, 5, 6, 7])('let go of out there it finds its way home (%i)', (corners) => {
    const { pig } = lead(corners, 'half', corners);
    const homing = new Homing(() => true);
    homing.send(pig, PLACE);
    let time = 0;
    let isIn = false;
    let most = 0;
    for (; time < 120 && !isIn; time += DT) {
      pig.step(DT, []);
      most = Math.max(most, moved(pig));
      isIn = homing.step({ x: pig.body.x + 1, z: pig.body.z });
    }
    expect(isIn).toBe(true);
    expect(most).toBeLessThan(0.1);
  });

  it('stays with whoever it has been handed over to, and trots about where nobody holds it', () => {
    const { pig, me } = lead(1, 'half');
    const stall = { x: me.x - 1.5, z: me.z + 1, facing: 0 };
    pig.follow(stall);
    for (let time = 0; time < 12; time += DT) pig.step(DT, []);
    expect(awayFrom(pig, stall)).toBeLessThan(0.9);
    const { x, z } = pig.body;
    for (let time = 0; time < 10; time += DT) pig.step(DT, []);
    expect(awayFrom(pig, { x, z })).toBeLessThan(0.3);
    pig.follow(null);
    let far = 0;
    for (let time = 0; time < 20; time += DT) {
      pig.step(DT, []);
      far = Math.max(far, awayFrom(pig, { x, z }));
      expect(pig.doing).toBe('led');
    }
    expect(far).toBeGreaterThan(0.6);
    expect(far).toBeLessThan(12);
  });
});

describe('in the windows of friends', () => {
  it('is where its owner says, without jerks, and gone when it is home', () => {
    const { pig } = raise(3);
    const { pig: seen, soiled } = raise(9);
    const me = someone(door.x, door.z);
    const told: ToldPig = { pig: 0, x: 0, y: 0, z: 0, facing: 0, doing: 0 };
    pig.breakOut(1, 'half');
    let [most, off] = [0, 0];
    for (let step = 0; step < 1200; step += 1) {
      walk(me, pig.body, 3.4, 0.4);
      pig.step(DT, [me]);
      // A report every so often, and not always on time.
      if (step % 3 === 0 && step % 21 !== 0) pig.tell(told);
      seen.mirror(DT, told, 'half');
      if (step < 30) continue;
      most = Math.max(most, moved(seen));
      off = Math.max(off, awayFrom(pig, seen.body));
    }
    expect([seen.slot, seen.growth, PIG_DOINGS[told.doing]]).toEqual([1, 'half', seen.doing]);
    expect(most).toBeLessThan(0.12);
    expect(off).toBeLessThan(0.6);
    expect(soiled.length).toBeLessThanOrEqual(1);
    pig.home();
    pig.tell(told);
    seen.mirror(DT, told, 'half');
    expect([told.pig, seen.slot]).toEqual([0, null]);
  });
});
