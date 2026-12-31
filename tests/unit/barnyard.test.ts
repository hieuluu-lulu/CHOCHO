import { describe, expect, it } from 'vitest';
import { STOCK_CONFIG } from '../../src/data/livestock';
import type { Barnyard } from '../../src/game/entities/Livestock/Barnyard';
import { BarnGround } from '../../src/game/entities/Livestock/BarnGround';
import type { Critter } from '../../src/game/entities/Livestock/Critter';
import type { Spot } from '../../src/game/navigation/Spot';
import {
  DAY,
  DT,
  EVENING,
  flatWorld,
  FULL,
  lookOf,
  NIGHT,
  PLACE,
  raise,
  someone,
} from './livestock-yard';

const { coop, door, hut, pan, pole, pond, strew, sty } = PLACE;
const YOUNG = { growth: 'young' } as const;
const GROWN = { growth: 'grown' } as const;
const COCK = { growth: 'grown', cock: true } as const;

const fowlsOf = (barn: Barnyard): Critter[] => barn.critters.filter(({ id }) => id !== 'pig');
const pigsOf = (barn: Barnyard): Critter[] => barn.critters.filter(({ id }) => id === 'pig');
const at = (barn: Barnyard, id: string, slot: number): Critter => {
  const found = barn.critters.find((each) => each.id === id && each.slot === slot);
  if (!found) throw new Error(`No ${id} ${String(slot)}`);
  return found;
};
const holds = ({ minX, maxX, minZ, maxZ }: typeof PLACE.bounds, { x, z }: Spot): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;
/** How far somebody has come in a step. */
const moved = ({ body }: Pick<Critter, 'body'>): number =>
  Math.hypot(body.x - body.previousX, body.y - body.previousY, body.z - body.previousZ);

describe('the animals behind a house by day', () => {
  it.each([1, 2, 3])('stay where there is room for them, whoever walks about (%i)', (seed) => {
    const { barn, run } = raise(seed);
    barn.show(lookOf(FULL));
    const ground = new BarnGround(PLACE, flatWorld());
    const me = someone(door.x, door.z, 1.4);
    const stray: string[] = [];
    let swims = 0;
    run(150, [me], DAY, (time) => {
      // Somebody goes round and round, right through the middle of them.
      me.x = pan.x + 1.4 + Math.cos(time * 0.5) * 2;
      me.z = pan.z + Math.sin(time * 0.5) * 2;
      for (const { id, slot, goer, body } of barn.critters) {
        if (body.afloat) swims += 1;
        const isRight = id === 'pig' ? holds(sty.floor, body) : ground.fits(goer, body.x, body.z);
        if (!isRight) stray.push(`${id} ${String(slot)} at ${String(time)}`);
      }
    });
    expect(stray).toEqual([]);
    // The ducks are out on their pond for a good part of the day.
    expect(swims * DT).toBeGreaterThan(120);
  });

  it.each([4, 5, 6])('get out from under whoever walks at them, even in a corner (%i)', (seed) => {
    const { barn, run } = raise(seed);
    barn.show(lookOf(FULL));
    const me = someone(door.x, door.z, 2);
    const { minX, maxX, minZ, maxZ } = PLACE.bounds;
    run(5, [me]);
    let [under, steps] = [0, 0];
    run(60, [me], DAY, (time) => {
      // At one of them after the other, as far as the walls let a person go.
      const target = fowlsOf(barn)[Math.floor(time / 7)];
      if (!target) return;
      const [dx, dz] = [target.body.x - me.x, target.body.z - me.z];
      const away = Math.max(Math.hypot(dx, dz), 1e-3);
      me.x = Math.min(Math.max(me.x + (dx / away) * 2 * DT, minX + 0.32), maxX - 0.32);
      me.z = Math.min(Math.max(me.z + (dz / away) * 2 * DT, minZ + 0.32), maxZ - 0.32);
      for (const { body } of fowlsOf(barn)) {
        steps += 1;
        if (body.distanceTo(me.x, me.z) < 0.1) under += 1;
      }
    });
    // Past somebody's legs it is a matter of a moment.
    expect(under / steps).toBeLessThan(0.002);
    // And nobody has got to where no way leads home from.
    [me.x, me.z] = [door.x, door.z];
    run(25, [me], EVENING);
    expect(barn.strays).toBe(0);
  });

  it('chicks run after a hen, and the hens scratch, peck and bathe in the dust', () => {
    const { barn, run } = raise(5);
    barn.show(lookOf({ chicken: [GROWN, GROWN, null, YOUNG, YOUNG] }));
    const seen = new Set<string>();
    let [near, steps] = [0, 0];
    run(200, [someone(door.x, door.z)], DAY, () => {
      for (const { doing } of barn.critters) seen.add(doing);
      const { body } = at(barn, 'chicken', 0);
      steps += 1;
      if (at(barn, 'chicken', 3).body.distanceTo(body.x, body.z) < 1.4) near += 1;
    });
    expect(near / steps).toBeGreaterThan(0.75);
    for (const each of ['pecks', 'scratches', 'bathes', 'preens', 'goes'])
      expect(seen).toContain(each);
  });

  it('are the same in every window with the same seed, and others with another', () => {
    const after = (seed: number): number[] => {
      const { barn, run } = raise(seed);
      barn.show(lookOf(FULL));
      run(60, [someone(door.x, door.z)]);
      return barn.critters.flatMap(({ body: { x, z, yaw } }) => [x, z, yaw]);
    };
    expect(after(8)).toEqual(after(8));
    expect(after(8)).not.toEqual(after(9));
  });

  it('stand still while nobody is anywhere near, and are about their day when somebody comes', () => {
    const { barn, run } = raise(6);
    barn.show(lookOf(FULL));
    const me = someone(door.x + 300, door.z);
    run(1, [me]);
    const spots = (): number[] => barn.critters.flatMap(({ body: { x, z } }) => [x, z]);
    const before = spots();
    run(20, [me]);
    expect(spots()).toEqual(before);
    me.x = door.x + 50;
    run(DT, [me]);
    const ground = new BarnGround(PLACE, flatWorld());
    for (const { goer, body } of fowlsOf(barn))
      expect(ground.fits(goer, body.x, body.z)).toBe(true);
    me.x = door.x + 300;
    run(1, [me]);
    me.x = door.x + 50;
    run(DT, [me], EVENING);
    expect(barn.strays).toBe(0);
  });
});

describe('in the evening, and in a storm', () => {
  it.each([1, 2, 3, 13, 63])('everybody goes in, one after the other (%i)', (seed) => {
    const { barn, run } = raise(seed);
    barn.show(lookOf(FULL));
    const me = someone(door.x, door.z);
    run(20 + seed, [me]);
    expect(barn.strays).toBe(9);
    let late = 0;
    let closest = Infinity;
    run(40, [me], EVENING, (time) => {
      if (barn.strays > 0) late = time;
      const climbing = barn.critters.filter(
        ({ id, along }) => id === 'chicken' && along > 0.05 && along < 0.9,
      );
      for (const one of climbing)
        for (const other of climbing)
          if (one !== other) closest = Math.min(closest, Math.abs(one.along - other.along));
    });
    expect(late).toBeLessThan(20);
    expect(closest).toBeGreaterThan(0.3);
    run(8, [me], NIGHT);
    for (const { id, body } of barn.critters) {
      const den = id === 'pig' ? sty.beds : id === 'chicken' ? [coop.nest] : [hut.nest];
      expect(Math.min(...den.map(({ x, z }) => body.distanceTo(x, z)))).toBeLessThan(0.9);
      expect(body.lie).toBeGreaterThan(0.9);
      expect(body.shut).toBe(true);
    }
    // And out they come in the morning.
    run(25, [me], DAY);
    expect(barn.strays).toBe(9);
  });

  it('the cock crows before it is day, and nobody else does', () => {
    const { barn, run, calls } = raise(3);
    barn.show(lookOf({ chicken: [GROWN, COCK, YOUNG] }));
    const me = someone(door.x, door.z);
    run(20, [me], EVENING);
    run(20, [me], NIGHT);
    expect(calls).not.toContain('crow');
    calls.length = 0;
    run(30, [me], EVENING);
    expect(calls.filter((call) => call === 'crow').length).toBeGreaterThanOrEqual(1);
    expect(barn.strays).toBe(0);
    const hens = raise(3);
    hens.barn.show(lookOf({ chicken: [GROWN, GROWN, YOUNG] }));
    hens.run(200, [me]);
    expect(hens.calls).not.toContain('crow');
  });
});

describe('at a meal', () => {
  it.each([
    ['chicken', pan, strew],
    ['duck', pond.bank, pond.stand],
  ] as const)('%ss come running, crowd round it, and eat until it is gone', (id, spot, stand) => {
    const { barn, run } = raise(2);
    barn.show(lookOf(FULL));
    const me = someone(stand.x, stand.z);
    run(25, [me]);
    barn.strew(id, spot, STOCK_CONFIG.meal);
    const flock = barn.critters.filter((each) => each.id === id);
    run(4, [me]);
    for (const { body } of flock) expect(body.distanceTo(spot.x, spot.z)).toBeLessThan(0.95);
    let [bowed, steps] = [0, 0];
    run(4, [me], DAY, () => {
      for (const { body } of flock) {
        steps += 1;
        if (body.bow > 0.3) bowed += 1;
      }
    });
    expect(bowed / steps).toBeGreaterThan(0.55);
    run(3, [me]);
    for (const { doing } of flock) expect(['eats', 'begs']).not.toContain(doing);
  });

  it('pigs eat side by side at their trough, with all the noise that belongs to it', () => {
    const { barn, run, calls } = raise(2);
    barn.show(lookOf(FULL));
    const me = someone(sty.stand.x, sty.stand.z);
    run(10, [me]);
    calls.length = 0;
    barn.fill(STOCK_CONFIG.meal);
    run(3, [me]);
    const [one, other] = pigsOf(barn);
    if (!one || !other) throw new Error('No pigs');
    for (const { doing, body } of [one, other]) {
      expect(doing).toBe('eats');
      expect(body.distanceTo(sty.trough.x, sty.trough.z)).toBeLessThan(0.85);
    }
    expect(one.body.distanceTo(other.body.x, other.body.z)).toBeGreaterThan(0.4);
    expect(calls).toContain('guzzle');
    run(STOCK_CONFIG.meal, [me]);
    expect([one.doing, other.doing]).not.toContain('eats');
  });

  it('hungry ones come to whoever is there and complain; those that were fed mind their business', () => {
    const begging = (fed: boolean): number => {
      const { barn, run } = raise(7);
      barn.show(lookOf(FULL, { fed }));
      const me = someone(strew.x, strew.z);
      let [count, steps] = [0, 0];
      run(20, [me], DAY, () => {
        for (const { doing } of fowlsOf(barn)) {
          steps += 1;
          if (doing === 'begs') count += 1;
        }
      });
      return count / steps;
    };
    expect(begging(false)).toBeGreaterThan(0.3);
    expect(begging(true)).toBe(0);
  });
});

describe('with somebody who looks after them', () => {
  /** Walks behind whoever is farthest from the way in. */
  function herd(barn: Barnyard, id: 'chicken' | 'duck', me: { x: number; z: number }): void {
    const { hatch } = id === 'chicken' ? coop : hut;
    const out = barn.critters.filter((each) => each.id === id && each.along <= 0);
    const far = out.sort((one, other) => other.distanceTo(hatch) - one.distanceTo(hatch))[0];
    if (!far) return;
    const [dx, dz] = [far.body.x - hatch.x, far.body.z - hatch.z];
    const length = Math.max(Math.hypot(dx, dz), 0.01);
    const goal = { x: far.body.x + (dx / length) * 1.2, z: far.body.z + (dz / length) * 1.2 };
    const away = Math.max(Math.hypot(goal.x - me.x, goal.z - me.z), 1e-3);
    const step = Math.min(1.9 * DT, away);
    me.x += ((goal.x - me.x) / away) * step;
    me.z += ((goal.z - me.z) / away) * step;
  }

  it.each([1, 2, 3])('are driven in with the pole, and stay in for a while (%i)', (seed) => {
    const { barn, run } = raise(seed);
    barn.show(lookOf(FULL));
    const me = someone(pole.x, pole.z, 1.9);
    run(20, [me]);
    barn.drive(me);
    const steps: number[] = [];
    for (const id of ['chicken', 'duck'] as const)
      run(35, [me], DAY, () => {
        herd(barn, id, me);
        steps.push(...fowlsOf(barn).map(moved));
      });
    expect([barn.straysOf('chicken'), barn.straysOf('duck'), barn.strays]).toEqual([0, 0, 0]);
    // They walk, and nobody has to run for their life.
    expect(Math.max(...steps)).toBeLessThan(2.7 * DT);
    expect(steps.reduce((sum, step) => sum + step, 0) / steps.length).toBeLessThan(0.6 * DT);
    barn.drive(null);
    run(15, [me]);
    expect(barn.strays).toBe(0);
    run(70, [me]);
    expect(barn.strays).toBe(9);
  });

  it('newcomers get out of the cage one after the other, and nobody pops up', () => {
    const { barn, run } = raise(3);
    barn.show(lookOf({ chicken: [GROWN] }));
    const me = someone(strew.x, strew.z);
    run(10, [me]);
    const cage = { x: me.x, z: me.z - 0.7 };
    barn.show(lookOf({ chicken: [GROWN, YOUNG, YOUNG, YOUNG] }), cage);
    const news = [1, 2, 3].map((slot) => at(barn, 'chicken', slot));
    for (const { body } of news) expect(body.distanceTo(cage.x, cage.z)).toBeLessThan(0.2);
    const out = new Map<number, number>();
    let most = 0;
    run(6, [me], DAY, (time) => {
      for (const critter of news) {
        most = Math.max(most, moved(critter));
        if (critter.doing !== 'arrives' && !out.has(critter.slot)) out.set(critter.slot, time);
      }
    });
    const [first = 0, second = 0, third = 0] = [1, 2, 3].map((slot) => out.get(slot));
    expect(second - first).toBeGreaterThan(0.4);
    expect(third - second).toBeGreaterThan(0.4);
    expect(most).toBeLessThan(0.1);
  });

  it('a piglet trots from its cage into the sty, through the gap', () => {
    const { barn, run } = raise(3);
    barn.show(lookOf({ pig: [{ growth: 'half' }] }));
    const me = someone(door.x, door.z);
    run(3, [me]);
    const cage = { x: strew.x, z: strew.z };
    barn.show(lookOf({ pig: [{ growth: 'half' }, YOUNG] }), cage);
    const piglet = at(barn, 'pig', 1);
    let [most, through] = [0, Infinity];
    run(10, [me], DAY, () => {
      most = Math.max(most, moved(piglet));
      through = Math.min(through, piglet.distanceTo(sty.gap));
    });
    expect(holds(sty.floor, piglet.body)).toBe(true);
    expect(through).toBeLessThan(0.3);
    expect(most).toBeLessThan(0.06);
  });

  it('whoever is put into a cage goes up into it, at the side of whoever takes it', () => {
    const { barn, run } = raise(2);
    barn.show(lookOf(FULL));
    const me = someone(strew.x, strew.z);
    run(5, [me]);
    const { body } = at(barn, 'chicken', 0);
    [me.x, me.z] = [body.x + 0.6, body.z];
    run(DT, [me]);
    barn.show(lookOf({ ...FULL, chicken: [null, ...FULL.chicken.slice(1)] }));
    const [parting] = barn.partings;
    expect(barn.critters.some(({ id, slot }) => id === 'chicken' && slot === 0)).toBe(false);
    expect(parting?.busy).toBe(true);
    run(1, [me]);
    expect(parting?.busy).toBe(false);
    expect(parting?.body.distanceTo(me.x, me.z)).toBeLessThan(0.5);
  });

  it('grow while nobody looks', () => {
    const { barn, run } = raise(2);
    barn.show(lookOf({ chicken: [YOUNG], pig: [YOUNG] }));
    const me = someone(strew.x, strew.z);
    run(2, [me]);
    const { animals } = barn;
    barn.show(lookOf({ chicken: [{ growth: 'half' }], pig: [{ growth: 'half' }] }));
    run(2, [me]);
    const shapes = (): string[] => barn.critters.map(({ body }) => body.shape);
    expect(shapes()).toEqual(['chick', 'piglet']);
    me.x += 30;
    run(0.2, [me]);
    expect(shapes()).toEqual(['pullet', 'shoat']);
    expect(barn.animals).not.toBe(animals);
  });

  it('a hen sits on her eggs until there are chicks, and those are up there with her', () => {
    const { barn, run } = raise(2);
    barn.show(lookOf({ chicken: [GROWN, GROWN] }, { eggs: 3, brood: 5 }));
    const me = someone(strew.x, strew.z);
    run(30, [me]);
    const hen = at(barn, 'chicken', 0);
    expect(hen.distanceTo(coop.nest)).toBeLessThan(0.2);
    expect(hen.body.lie).toBeGreaterThan(0.9);
    expect(barn.strays).toBe(1);
    expect(barn.nests.map(({ eggs }) => eggs)).toEqual([3, 3]);
    run(30, [me], NIGHT);
    barn.show(lookOf({ chicken: [GROWN, GROWN, YOUNG, YOUNG] }));
    for (const slot of [2, 3])
      expect(at(barn, 'chicken', slot).distanceTo(coop.nest)).toBeLessThan(0.9);
    expect(barn.strays).toBe(0);
    run(30, [me], DAY);
    expect(barn.strays).toBe(4);
  });

  it('a pig comes to the wall, is white with lather, and shakes itself at the end', () => {
    const { barn, run } = raise(2);
    barn.show(lookOf(FULL, { clean: false }));
    const me = someone(sty.stand.x, sty.stand.z);
    run(40, [me]);
    const { body } = at(barn, 'pig', 0);
    expect(body.mud).toBeGreaterThan(0.3);
    const { wash } = STOCK_CONFIG;
    barn.tend(0, 'wash', wash);
    let [foam, shakes] = [0, 0];
    run(wash, [me], DAY, (time) => {
      foam = Math.max(foam, body.foam);
      if (shakes === 0 && body.shake > 0.5) shakes = time;
    });
    expect(foam).toBeGreaterThan(0.8);
    expect(shakes / wash).toBeGreaterThan(0.75);
    barn.show(lookOf(FULL, { clean: true }));
    run(3, [me]);
    expect(body.mud).toBeLessThan(0.1);
    expect(body.foam).toBeLessThan(0.05);
  });

  it('a pig that is scratched falls over onto its side, and gets up again', () => {
    const { barn, run } = raise(2);
    barn.show(lookOf(FULL));
    const me = someone(sty.stand.x, sty.stand.z);
    run(10, [me]);
    const { body } = at(barn, 'pig', 1);
    const { scratch } = STOCK_CONFIG;
    barn.tend(1, 'scratch', scratch);
    run(scratch * 0.5, [me]);
    expect(Math.abs(body.flop)).toBeGreaterThan(0.9);
    expect(body.shut).toBe(true);
    run(scratch * 0.5 + 0.6, [me]);
    expect(Math.abs(body.flop)).toBeLessThan(0.1);
    expect(body.shut).toBe(false);
  });
});
