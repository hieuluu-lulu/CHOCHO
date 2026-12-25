import { describe, expect, it } from 'vitest';
import { RING_LENDING_CONFIG } from '../../src/data/pastimes';
import { createPose, PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { holdRing, swim, type Swimming } from '../../src/game/entities/Figure/swimPoses';
import { RingLending } from '../../src/game/pastimes/RingLending';
import { PastimeSystem } from '../../src/game/systems/PastimeSystem';
import { Child, DT, finish, STILL, trading } from './trading';

const PLACES = { rings: { x: 0, z: 0 }, jetty: { x: 20, z: 0 }, inland: -18 };

function atTheRack() {
  const { exchange, events, emit } = trading();
  const around = { afloat: false, laden: false };
  const rings = new RingLending(
    PLACES,
    () => around.laden,
    () => around.afloat,
    exchange,
    emit,
  );
  const system = new PastimeSystem([rings]);
  const child = new Child();
  const wait = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) system.update(DT, child, STILL);
    system.look(child.position, false);
  };
  const deal = (): void => {
    system.interact(child);
    finish(rings, child);
    wait(DT);
  };
  wait(DT);
  return { rings, system, child, events, around, wait, deal };
}

describe('borrowing a swim ring', () => {
  it('goes from hand to hand, floats somebody, and is brought back', () => {
    const { rings, system, child, events, around, wait, deal } = atTheRack();
    expect([system.action, system.amount, rings.worn]).toEqual(['borrowRing', null, false]);
    deal();
    expect([rings.worn, system.view?.line, events]).toEqual([true, 'lent', ['take']]);
    // It is told once, and then they are left in peace.
    wait(RING_LENDING_CONFIG.telling + 0.1);
    expect(system.view).toBeNull();
    child.goTo({ x: 25, z: 0 });
    around.afloat = true;
    wait(RING_LENDING_CONFIG.enough / 2);
    expect([system.view?.line, events]).toEqual(['float', ['take']]);
    wait(RING_LENDING_CONFIG.enough);
    expect(events).toEqual(['take', 'done']);
    around.afloat = false;
    child.goTo({ x: 1, z: 0 });
    wait(DT);
    expect(system.action).toBe('returnRing');
    deal();
    expect([rings.worn, system.view?.line, system.action]).toEqual([false, 'back', 'borrowRing']);
  });

  it('is not for whoever has something on their back, or sits on a bicycle', () => {
    const { rings, child, around } = atTheRack();
    expect(rings.distanceFrom(child.position, true)).toBe(Infinity);
    around.laden = true;
    expect(rings.distanceFrom(child.position, false)).toBe(Infinity);
    around.laden = false;
    child.goTo({ x: RING_LENDING_CONFIG.reach + 0.1, z: 0 });
    expect(rings.distanceFrom(child.position, false)).toBe(Infinity);
  });

  it('stays at the beach, whichever way somebody leaves it', () => {
    const { rings, child, wait, deal, system } = atTheRack();
    deal();
    child.goTo({ x: PLACES.inland + 1, z: 0 });
    wait(DT);
    expect(rings.worn).toBe(true);
    system.reset();
    child.goTo({ x: PLACES.inland - 1, z: 0 });
    wait(DT);
    expect([rings.worn, system.view]).toEqual([false, null]);
  });
});

describe('somebody in the water', () => {
  const still: Swimming = { surface: 1.1, stroke: 0.2, prone: 0, hurry: 0, under: 0, ring: 0 };
  const posed = (how: Partial<Swimming>) => {
    const pose = createPose();
    swim(pose, { ...still, ...how }, 1);
    return pose;
  };

  it('treads it upright, and lies in it to get somewhere', () => {
    expect(Math.abs(posed({}).tilt)).toBeLessThan(0.3);
    expect(posed({ prone: 1 }).tilt).toBeLessThan(-1);
    // Whatever they do, the head looks ahead instead of at the bottom.
    for (const hurry of [0, 1]) {
      const { tilt, nod } = posed({ prone: 1, hurry });
      expect(Math.abs(tilt + nod)).toBeLessThan(0.45);
    }
    expect(posed({ under: 1 }).bob).toBeLessThan(posed({}).bob - 0.5);
  });

  it('hangs upright in a swim ring, and hardly goes under with it', () => {
    for (const prone of [0, 1]) expect(Math.abs(posed({ prone, ring: 1 }).tilt)).toBeLessThan(0.3);
    const dip = (ring: number): number => posed({ ring }).bob - posed({ ring, under: 1 }).bob;
    expect(dip(1)).toBeLessThan(dip(0) / 2);
    const pose = createPose();
    holdRing(pose, 0, 1);
    expect(Math.min(pose.leftArmSpread, pose.rightArmSpread)).toBeGreaterThan(0.6);
  });

  it('pulls faster the faster they swim, tucks up to jump in, and goes under for a moment', () => {
    const strokesIn = (speed: number): number => {
      const animator = new PlayerAnimator();
      for (let step = 0; step < 4 / DT; step += 1)
        animator.step(DT, { horizontalSpeed: speed, grounded: true, afloat: 1.1 });
      return animator.strokes;
    };
    expect(strokesIn(0)).toBeGreaterThan(1);
    expect(strokesIn(3.2)).toBeGreaterThan(strokesIn(1.9) * 1.4);

    const animator = new PlayerAnimator();
    for (let step = 0; step < 0.5 / DT; step += 1)
      animator.step(DT, { horizontalSpeed: 2, grounded: false, plunging: true });
    expect(Math.min(animator.pose.leftKnee, animator.pose.rightKnee)).toBeGreaterThan(1.8);
    let lowest = Infinity;
    for (let step = 0; step < 2.5 / DT; step += 1) {
      animator.step(DT, { horizontalSpeed: 0, grounded: true, afloat: 1.1 });
      lowest = Math.min(lowest, animator.pose.bob);
    }
    expect(lowest).toBeLessThan(animator.pose.bob - 0.5);
  });
});
