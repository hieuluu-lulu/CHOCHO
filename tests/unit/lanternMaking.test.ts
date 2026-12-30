// @vitest-environment jsdom
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  CRAFTED_KINDS,
  FAIR_CONFIG,
  FAIR_HOURS,
  LANTERN_KINDS,
  LANTERN_STEPS,
  lanternCode,
  lanternOf,
} from '../../src/data/fair';
import { craftMoment, createCraftMoment } from '../../src/game/entities/Fair/craftHands';
import { lanternShape } from '../../src/game/entities/Fair/LanternShapes';
import { createPose } from '../../src/game/entities/Player/PlayerAnimator';
import { HandLantern } from '../../src/game/entities/Story/HandLantern';
import { LanternMaking } from '../../src/game/pastimes/fair/LanternMaking';
import type { Stand } from '../../src/game/pastimes/group/Stand';
import type { PastimeEvent, Performer, Steering } from '../../src/game/pastimes/Pastime';
import { NEIGHBORHOOD_FAIR } from '../../src/game/world/neighborhood/fairGround';
import { playAlone } from './playAlone';

const DT = 1 / 60;
const STILL: Steering = { moveX: 0, moveY: 0, cameraYaw: 0 };
const WALKS: Steering = { ...STILL, moveY: 1 };
const { mat } = NEIGHBORHOOD_FAIR;
const seatAt = (index: number): Stand => {
  const seat = mat.seats[index];
  if (!seat) throw new Error('There is no such seat');
  return seat;
};
const [SEAT, NEXT] = [seatAt(0), seatAt(1)];
const { takes, admires, struck, catches } = FAIR_CONFIG.craft;

/** Somebody who sits down where they are put. */
class Child implements Performer {
  readonly position = new Vector3(SEAT.x, 0, SEAT.z + 0.5);
  facing = 0;
  readonly horizontalSpeed = 0;
  face(facing: number): void {
    this.facing = facing;
  }
  carry(position: Vector3, _velocity: Vector3, facing: number): void {
    this.placeAt(position, facing);
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
}

function onTheMat() {
  const night = { open: true, out: true };
  const there = { makers: true, friend: false };
  const heard: PastimeEvent[] = [];
  const making = new LanternMaking({
    ...{ place: { mat }, night, floorAt: () => 0 },
    taken: (seat) => there.friend && seat === SEAT,
    helped: () => there.makers,
    emit: (event) => heard.push(event),
  });
  const child = new Child();
  const run = (seconds: number, steering = STILL): void => {
    for (let step = 0; step < seconds / DT; step += 1) making.update(DT, child, steering);
  };
  const sit = (): void => {
    making.interact(child);
    run(1.2);
  };
  /** One step of the work after the other, up to but without this one. */
  const work = (until: number = LANTERN_STEPS.length): void => {
    for (const step of LANTERN_STEPS.slice(making.laid, until)) {
      expect(making.action, step).toBe('makeLantern');
      making.interact(child);
      run(takes[step] + 0.05);
    }
  };
  return { making, night, there, heard, child, run, sit, work };
}

describe('making a lantern', () => {
  it('begins with a choice, for as long as nothing is begun', () => {
    const { making, sit, child } = onTheMat();
    expect(making.distanceFrom(child.position, false)).toBeLessThan(1);
    expect(making.action).toBe('sitToCraft');
    sit();
    const seen = CRAFTED_KINDS.map(() => {
      expect([making.line, making.other]).toEqual(['choosing', 'nextLantern']);
      const { subject } = making;
      making.interactOther();
      return subject;
    });
    expect(seen).toEqual([...CRAFTED_KINDS]);
    expect(making.subject).toBe(CRAFTED_KINDS[0]);
    making.interact(child);
    expect(making.other).toBeNull();
    making.interactOther();
    expect(making.kind).toBe(CRAFTED_KINDS[0]);
  });

  it('goes step by step, and none of them can be hurried', () => {
    const { making, sit, child, run } = onTheMat();
    sit();
    LANTERN_STEPS.forEach((step, index) => {
      making.interact(child);
      expect([making.line, making.count]).toEqual([step, index]);
      run(takes[step] / 2);
      expect(making.action).toBeNull();
      making.interact(child);
      expect(making.laid).toBe(index + 1);
      expect(making.work).toBeCloseTo(index + 0.5, 1);
      if (step !== 'candle') run(takes[step] / 2 + 0.05);
    });
  });

  it('is lit by somebody else, and then carried', () => {
    const { making, sit, child, run, work, heard } = onTheMat();
    sit();
    making.interactOther();
    work(4);
    expect(making.held).toBeNull();
    making.interact(child);
    run(takes.candle * (struck + 0.05));
    expect(heard.filter((event) => event === 'light')).toHaveLength(1);
    // Nobody runs away from a match.
    run(0.3, WALKS);
    expect([making.active, making.held, making.lit]).toEqual([true, null, null]);
    run(takes.candle * (catches - struck));
    expect([making.held, making.lit, making.line]).toEqual(['carp', 'carp', 'made']);
    run(takes.candle + admires);
    expect([making.active, making.held, making.lit]).toEqual([false, 'carp', null]);
    expect(heard.filter((event) => event === 'give')).toHaveLength(1);
    expect(child.position.distanceTo(new Vector3(SEAT.x, mat.thick, SEAT.z))).toBeGreaterThan(0.2);
  });

  it('may be left, and then there is nothing to carry', () => {
    const { making, sit, run, work, child } = onTheMat();
    sit();
    work(3);
    run(1, WALKS);
    expect([making.active, making.held, making.laid]).toEqual([false, null, 0]);
    // The next one is begun from the beginning.
    child.position.set(SEAT.x, 0, SEAT.z + 0.5);
    sit();
    expect([making.line, making.count]).toEqual(['choosing', 0]);
  });

  it('can be done again, with the first one put down beside them', () => {
    const { making, sit, run, work, there } = onTheMat();
    sit();
    work();
    run(admires + 0.5);
    sit();
    expect(making.spares.map(({ kind }) => kind)).toEqual(['star']);
    // Whoever thinks better of it takes the old one up again.
    run(1, WALKS);
    expect([making.spares.length, making.held]).toEqual([0, 'star']);
    sit();
    making.interactOther();
    work();
    run(admires + 0.5);
    expect([making.held, making.spares.length]).toEqual(['carp', 1]);
    there.makers = false;
    run(DT);
    expect(making.spares).toEqual([]);
  });

  it('keeps it until the morning, wherever the player is put', () => {
    const { making, sit, run, work, night } = onTheMat();
    sit();
    work();
    making.reset();
    expect([making.active, making.held]).toEqual([false, 'star']);
    night.open = false;
    expect(making.held).toBe('star');
    night.out = false;
    expect(making.held).toBeNull();
    run(DT);
    // On the next evening they have to make another one.
    [night.open, night.out] = [true, true];
    expect(making.held).toBeNull();
  });

  it('is only to be had while somebody is there who shows it, and the seat is free', () => {
    const { making, child, there, night, sit } = onTheMat();
    const away = (riding = false): number => making.distanceFrom(child.position, riding);
    expect(away(true)).toBe(Infinity);
    there.makers = false;
    expect(away()).toBe(Infinity);
    there.makers = true;
    night.open = false;
    expect(away()).toBe(Infinity);
    night.open = true;
    there.friend = true;
    expect(away()).toBeGreaterThan(1);
    child.position.x += 0.7;
    sit();
    expect(making.place?.x).toBe(NEXT.x);
  });
});

describe('the hands that make it', () => {
  it('are never far from the work, and never jump', () => {
    const [now, before] = [createCraftMoment(), createCraftMoment()];
    craftMoment(0, before);
    for (let work = 0.004; work < LANTERN_STEPS.length; work += 0.004) {
      craftMoment(work, now);
      for (const hand of ['left', 'right'] as const) {
        const label = `${hand} at ${work.toFixed(2)}`;
        expect(now[hand].distanceTo(before[hand]), label).toBeLessThan(0.04);
        expect(now[hand].y, label).toBeGreaterThan(0);
        expect(Math.hypot(now[hand].x, now[hand].z), label).toBeLessThan(0.75);
        before[hand].copy(now[hand]);
      }
    }
    expect(now.lift).toBe(1);
  });
});

describe('a lantern in the hand', () => {
  it('has a code of its own for everybody who plays along', () => {
    for (const kind of LANTERN_KINDS) expect(lanternOf(lanternCode(kind))).toBe(kind);
    expect(lanternOf(lanternCode(null))).toBeNull();
  });

  it('is put together once for all who carry one like it', () => {
    const [one, other] = [new HandLantern(), new HandLantern()];
    const feet = new Vector3(3, 1, -2);
    for (const kind of LANTERN_KINDS) {
      const { shape } = lanternShape(kind);
      expect(lanternShape(kind).shape).toBe(shape);
      for (const lantern of [one, other]) {
        lantern.take(kind);
        lantern.hang(feet, 0.4, createPose(), 1.3);
        const [hangs] = lantern.object.children;
        expect(hangs).toMatchObject({ geometry: shape });
        expect(hangs?.position.distanceTo(feet)).toBeLessThan(1.2);
        expect(hangs?.position.y).toBeGreaterThan(feet.y + 0.2);
      }
    }
    one.dispose();
    other.dispose();
  });
});

describe('at the fair', () => {
  it('is made on the mat, and carried off until the morning', () => {
    const game = playAlone({ x: SEAT.x, z: SEAT.z + 1 });
    const { progress, run, hud, ask, until } = game;
    progress.clock.restore({ day: 2, time: FAIR_HOURS.parade[0] + 6 });
    until('there is a place on the mat', () => hud().prompt?.action === 'sitToCraft', 40);
    run(DT, { interactPressed: true });
    until('they have sat down', () => hud().prompt?.action === 'makeLantern', 4);
    expect(hud().pastime).toMatchObject({ line: 'choosing', other: 'nextLantern' });
    run(DT, { throwPressed: true });
    expect(hud().pastime?.subject).toBe('carp');
    for (const step of LANTERN_STEPS) {
      until(step, () => hud().prompt?.action === 'makeLantern', 5);
      run(DT, { interactPressed: true });
      run(0.1);
      expect(hud().pastime?.line).toBe(step);
    }
    until('they are up again', () => ask('lantern.held') === 'carp' && ask('pastime') === '', 9);
    // There was no lesson in that yet: that is for whoever walks along.
    expect(progress.hasLesson('carry-lantern')).toBe(false);
    progress.clock.restore({ day: 3, time: 60 });
    run(0.2);
    expect(ask('lantern.held')).toBe('');
  });
});
