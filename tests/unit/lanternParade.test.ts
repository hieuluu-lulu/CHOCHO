import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FAIR_CONFIG, FAIR_HOURS } from '../../src/data/fair';
import { LanternParade } from '../../src/game/pastimes/fair/LanternParade';
import { LanternWalking } from '../../src/game/pastimes/fair/LanternWalking';
import {
  createWalkSpot,
  headAt,
  LanternWay,
  LINES_UP,
  MARCHERS,
  placeOf,
} from '../../src/game/pastimes/fair/lanternWalk';
import { Tagalong } from '../../src/game/pastimes/fair/Tagalong';
import type { PastimeEvent, Performer } from '../../src/game/pastimes/Pastime';
import { FairNight } from '../../src/game/systems/FairNight';
import { NEIGHBORHOOD_FAIR } from '../../src/game/world/neighborhood/fairGround';

const DT = 1 / 60;
const { parade } = NEIGHBORHOOD_FAIR;
const way = new LanternWay(parade.corners);
const [FROM, TO] = FAIR_HOURS.parade;
const LEAVES = FAIR_HOURS.leaves[0];

/** The procession on some evening, with somebody who may stand in its way. */
function onTheEvening(time: number) {
  const night = new FairNight();
  const player = { x: 500, z: 500 };
  const beats: { readonly what: string; readonly at: number }[] = [];
  let now = time;
  const line = new LanternParade({
    ...{ parade, night, hush: { sees: () => false, blind: false }, ways: null },
    others: () => [player],
    onBeat: (what) => beats.push({ what, at: now }),
  });
  const step = (): void => {
    night.step({ day: 2, time: now, engaged: false, told: true });
    line.step(DT);
    now += DT;
  };
  const run = (until: number, each: () => void = () => undefined): void => {
    while (now < until) {
      step();
      each();
    }
  };
  step();
  const leap = (to: number): void => {
    now = to;
  };
  return { line, night, player, beats, run, leap };
}

describe('rước đèn', () => {
  it('waits, lines up, goes round the village, and comes back to where everybody stood', () => {
    const { line, run, beats } = onTheEvening(FROM - 40);
    const { walkers } = line;
    const homes = parade.stands;
    const awayFromHome = (index: number): number => {
      const { x, z } = homes[index] ?? { x: 0, z: 0 };
      return walkers[index]?.body.awayFrom(x, z) ?? Infinity;
    };
    run(FROM - LINES_UP - 0.5);
    for (const index of walkers.keys())
      expect(awayFromHome(index), String(index)).toBeLessThan(0.1);
    expect([line.tune, beats.length]).toEqual([null, 0]);
    // Everybody is in their place when the drum begins.
    run(FROM);
    const spot = createWalkSpot();
    walkers.forEach(({ body }, index) => {
      const marcher = MARCHERS[index];
      if (!marcher) return;
      placeOf(way, marcher, 0, spot);
      expect(body.awayFrom(spot.x, spot.z), String(index)).toBeLessThan(1.3);
    });
    run(FROM + 60);
    expect(MARCHERS.every((_, index) => line.isMarching(index))).toBe(true);
    walkers.forEach(({ body }, index) => {
      const marcher = MARCHERS[index];
      if (!marcher) return;
      placeOf(way, marcher, 60, spot);
      expect(body.awayFrom(spot.x, spot.z), String(index)).toBeLessThan(0.75);
    });
    // Two strokes in a second, but for the rests.
    expect(beats.length).toBeGreaterThan(110);
    expect(new Set(beats.map(({ what }) => what))).toEqual(new Set(['drum', 'rim']));
    run(TO + 14);
    expect(MARCHERS.some((_, index) => line.isMarching(index))).toBe(false);
    for (const index of walkers.keys())
      expect(awayFromHome(index), String(index)).toBeLessThan(0.3);
    const last = beats.length;
    run(TO + 20);
    expect(beats.length).toBe(last);
  });

  it('goes at a walk: nobody leaps, and nobody stands in somebody else', () => {
    const { line, run } = onTheEvening(FROM - 20);
    const before = line.walkers.map(({ body: { x, z } }) => ({ x, z }));
    run(TO + 10, () => {
      line.walkers.forEach(({ body }, index) => {
        const last = before[index];
        if (!last) return;
        expect(body.awayFrom(last.x, last.z), String(index)).toBeLessThan(5 * DT);
        [last.x, last.z] = [body.x, body.z];
      });
      for (const { body } of line.walkers)
        for (const { body: other } of line.walkers)
          if (other !== body) expect(body.awayFrom(other.x, other.z)).toBeGreaterThan(0.28);
    });
  });

  it('goes round whoever stands in the way, and catches up', () => {
    const { line, player, run } = onTheEvening(FROM + 14);
    const ahead = way.at(headAt(20), createWalkSpot());
    [player.x, player.z] = [ahead.x, ahead.z];
    let closest = Infinity;
    run(FROM + 32, () => {
      for (const { body } of line.walkers)
        closest = Math.min(closest, body.awayFrom(player.x, player.z));
    });
    expect(closest).toBeGreaterThan(0.45);
    const spot = createWalkSpot();
    line.walkers.forEach(({ body }, index) => {
      const marcher = MARCHERS[index];
      if (!marcher) return;
      placeOf(way, marcher, 32, spot);
      expect(body.awayFrom(spot.x, spot.z), String(index)).toBeLessThan(1);
    });
  });

  it('is where the hour has it for whoever comes later, or sleeps through some of it', () => {
    const { line, run, leap, beats } = onTheEvening(FROM - 30);
    run(FROM - 25);
    leap(FROM + 50);
    run(FROM + 50.2);
    const drum = line.walkers[0]?.body;
    const head = way.at(headAt(50.1), createWalkSpot());
    expect(drum?.awayFrom(head.x, head.z)).toBeLessThan(0.6);
    // Whatever was played in between nobody hears all at once.
    expect(beats.length).toBeLessThan(3);
    leap(LEAVES - 10);
    run(LEAVES - 9.8);
    const [home] = parade.stands;
    expect(drum?.awayFrom(home?.x ?? 0, home?.z ?? 0)).toBeLessThan(0.1);
  });
});

describe('walking along', () => {
  function beside(held: boolean) {
    const night = new FairNight();
    const has = { lantern: held };
    const heard: PastimeEvent[] = [];
    const walking = new LanternWalking({
      ...{ place: { parade }, night, held: () => has.lantern },
      emit: (event) => heard.push(event),
    });
    const player = somebody();
    const at = (time: number, seconds: number, goes: 'along' | 'elsewhere', speed = 1.72): void => {
      const spot = createWalkSpot();
      for (let since = 0; since < seconds; since += DT) {
        const now = time + since;
        night.step({ day: 2, time: now, engaged: false, told: true });
        if (goes === 'along') way.at(headAt(now - FROM) - 3, spot);
        else [spot.x, spot.z] = [500, 500];
        player.position.set(spot.x, 0, spot.z);
        walking.update(DT, { ...player, horizontalSpeed: speed });
      }
    };
    return { walking, night, heard, at, has };
  }
  const { counts, pace } = FAIR_CONFIG.parade;

  it('counts for whoever has a lantern, once in an evening', () => {
    const { walking, heard, at } = beside(true);
    at(FROM - 30, 1, 'elsewhere');
    expect([walking.attended, walking.line]).toEqual([true, 'soon']);
    at(FROM - 29, 20, 'elsewhere');
    expect(walking.attended).toBe(false);
    at(FROM + 1, 1, 'elsewhere');
    expect([walking.attended, walking.line, walking.gauge]).toEqual([true, 'join', null]);
    const half = counts / pace / 2;
    at(FROM + 10, half, 'along');
    expect(walking.line).toBe('walking');
    expect(walking.gauge).toBeCloseTo(0.5, 1);
    // Running round beside them brings nobody there much sooner, and standing still never does.
    at(FROM + 10 + half, 5, 'along', 0);
    expect(walking.gauge).toBeCloseTo(0.5, 1);
    expect(heard).toEqual([]);
    at(FROM + 15 + half, half + 0.5, 'along');
    expect(heard).toEqual(['done']);
    expect([walking.walked, walking.attended, walking.line]).toEqual([true, true, 'walked']);
    at(FROM + 16 + half * 2, 10, 'along');
    expect([walking.attended, heard.length]).toEqual([false, 1]);
  });

  it('is told where one makes a lantern if one has none, and not again and again', () => {
    const { walking, heard, at, has } = beside(false);
    at(FROM - 20, 2, 'elsewhere');
    at(FROM + 1, 2, 'elsewhere');
    expect(walking.attended).toBe(false);
    at(FROM + 5, 4, 'along');
    expect([walking.attended, walking.line, walking.beside]).toEqual([true, 'without', true]);
    at(FROM + 9, 60, 'along');
    expect([walking.attended, walking.walked, heard.length]).toEqual([false, false, 0]);
    has.lantern = true;
    at(FROM + 69, 1, 'along');
    expect([walking.attended, walking.line]).toEqual([true, 'walking']);
  });

  it('says where they are, and begins anew on the next evening', () => {
    const { walking, night, at } = beside(true);
    expect(walking.front).toBeNull();
    at(FROM + 20, 1, 'along');
    const head = way.at(headAt(21), createWalkSpot());
    const { x, z } = walking.front ?? { x: 0, z: 0 };
    expect(Math.hypot(x - head.x, z - head.z)).toBeLessThan(0.2);
    at(FROM + 21, counts / pace + 1, 'along');
    expect(walking.walked).toBe(true);
    night.step({ day: 3, time: 100, engaged: false, told: false });
    walking.update(DT, somebody());
    expect([walking.walked, walking.attended, walking.front]).toEqual([false, false, null]);
  });
});

function somebody(): Performer {
  return {
    ...{ position: new Vector3(), facing: 0, horizontalSpeed: 0 },
    ...{ face: () => undefined, carry: () => undefined, placeAt: () => undefined },
  };
}

describe('a puppy behind the procession', () => {
  it('keeps up with whoever it belongs to, and sits down when they stand still', () => {
    const puppy = new Tagalong();
    const owner = { x: 0, z: 0 };
    puppy.put({ x: 0, z: 1.2 }, 0);
    for (let step = 0; step < 600; step += 1) {
      owner.z -= 1.72 * DT;
      puppy.step(DT, { x: 0, z: owner.z + 1.2 }, owner);
      expect(Math.hypot(puppy.x - owner.x, puppy.z - owner.z)).toBeLessThan(2.4);
    }
    expect(puppy.sits).toBe(false);
    for (let step = 0; step < 300; step += 1) puppy.step(DT, { x: 0, z: owner.z + 1.2 }, owner);
    expect([puppy.sits, puppy.speed < 0.1]).toEqual([true, true]);
  });
});
