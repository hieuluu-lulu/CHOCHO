import { describe, expect, it } from 'vitest';
import { DOG_PROFILES, type DogProfile } from '../../src/data/dogs';
import { DogBody } from '../../src/game/entities/Dog/DogBody';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';

const DT = 1 / 60;
const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const PROFILE: DogProfile = DOG_PROFILES.vang;

function wall(x: number, z: number, sizeX: number, sizeZ: number, maxY = 2): Solid {
  return { kind: 'box', x, z, halfX: sizeX / 2, halfZ: sizeZ / 2, yaw: 0, minY: 0, maxY };
}

function setup(solids: Solid[] = [], profile = PROFILE, facing = 0) {
  const body = new DogBody(new CollisionWorld(solids, BOUNDS), profile, 0, 0, facing);
  /** Runs towards a spot and returns the largest change per step of speed, facing and position. */
  const run = (seconds: number, x: number, z: number, speed: number, standOff: number | null) => {
    const worst = { acceleration: 0, turn: 0, stride: 0 };
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      const before = { speed: body.speed, facing: body.facing, position: body.position.clone() };
      body.moveTowards(DT, x, z, speed, standOff);
      worst.acceleration = Math.max(worst.acceleration, Math.abs(body.speed - before.speed) / DT);
      worst.turn = Math.max(worst.turn, Math.abs(body.facing - before.facing) / DT);
      worst.stride = Math.max(worst.stride, body.position.distanceTo(before.position) / DT);
    }
    return worst;
  };
  return { body, run };
}

describe('DogBody', () => {
  it('speeds up no faster than its acceleration and tops out at the speed asked for', () => {
    const { body, run } = setup();
    body.moveTowards(DT, 0, -50, PROFILE.runSpeed);
    expect(body.speed).toBeCloseTo(PROFILE.acceleration * DT);

    const worst = run(2, 0, -50, PROFILE.runSpeed, null);
    expect(body.speed).toBeCloseTo(PROFILE.runSpeed);
    expect(worst.acceleration).toBeLessThanOrEqual(PROFILE.acceleration + 1e-6);
    expect(worst.stride).toBeLessThanOrEqual(PROFILE.runSpeed + 1e-6);
    expect(body.position.x).toBeCloseTo(0);
    expect(body.position.z).toBeLessThan(-7);
    expect(body.position.y).toBe(0);
  });

  it('cannot turn around on the spot: the turn takes time and slows it down', () => {
    const { body, run } = setup();
    run(1.5, 0, -50, PROFILE.runSpeed, null);
    const before = body.position.z;

    // The target is now straight behind.
    const worst = run(0.25, 0, 50, PROFILE.runSpeed, null);
    expect(worst.turn).toBeLessThanOrEqual(PROFILE.turnRate + 1e-6);
    expect(Math.abs(body.facing)).toBeLessThan(PROFILE.turnRate * 0.25 + 1e-6);
    expect(Math.abs(body.facing)).toBeLessThan(Math.PI * 0.6);
    // Still carried forward by its momentum, but slower.
    expect(body.position.z).toBeLessThan(before);
    expect(body.speed).toBeLessThan(PROFILE.runSpeed * 0.7);

    run(3, 0, 50, PROFILE.runSpeed, null);
    expect(Math.cos(body.facing - Math.PI)).toBeCloseTo(1);
    expect(body.position.z).toBeGreaterThan(before + 5);
  });

  it('reaches a spot beside it instead of circling around it', () => {
    for (const profile of Object.values(DOG_PROFILES)) {
      const { body, run } = setup([], profile);
      run(1, 0, -50, profile.runSpeed, null);
      const [x, z] = [body.position.x + 1.2, body.position.z];
      let closest = Infinity;
      for (let i = 0; i < 120; i += 1) {
        body.moveTowards(DT, x, z, profile.runSpeed);
        closest = Math.min(closest, Math.hypot(body.position.x - x, body.position.z - z));
      }
      expect(closest, profile.id).toBeLessThan(0.3);
    }
  });

  it('brakes in time to stop at a distance from a spot', () => {
    const { body, run } = setup();
    const worst = run(5, 0, -12, PROFILE.runSpeed, 1);
    // Within a few centimeters of one meter short of the spot.
    expect(body.position.z).toBeCloseTo(-11, 1);
    expect(body.speed).toBeLessThan(0.3);
    expect(worst.acceleration).toBeLessThanOrEqual(PROFILE.acceleration + 1e-6);
  });

  it('keeps up with a spot that moves away while braking for it', () => {
    const { body } = setup();
    let target = -3;
    for (let i = 0; i < 300; i += 1) {
      target -= 3 * DT;
      body.moveTowards(DT, 0, target, PROFILE.runSpeed, 0.9, 3);
    }
    // Follows at about the stand-off instead of falling behind or running into it.
    expect(body.position.z - target).toBeGreaterThan(0.75);
    expect(body.position.z - target).toBeLessThan(1.1);
    expect(body.speed).toBeCloseTo(3, 0);
  });

  it('is stopped by a wall and does not pass through it at full speed', () => {
    const { body, run } = setup([wall(0, -6, 20, 0.3)]);
    run(4, 0, -30, PROFILE.runSpeed, null);
    expect(body.position.z).toBeCloseTo(-5.85 + PROFILE.radius, 3);
    expect(body.speed).toBe(0);
  });

  it('steps over a kerb and stays on the ground', () => {
    const { body, run } = setup([wall(0, -3, 20, 0.3, 0.08)]);
    run(3, 0, -30, PROFILE.walkSpeed, null);
    expect(body.position.z).toBeLessThan(-3.5);
    expect(body.position.y).toBe(0);
  });

  it('turns to look at a spot without leaving its place, and comes to rest', () => {
    const { body, run } = setup();
    run(1, 0, -50, PROFILE.walkSpeed, null);
    for (let i = 0; i < 60; i += 1) body.halt(DT);
    expect(body.speed).toBe(0);
    const { x, z } = body.position;

    for (let i = 0; i < 90; i += 1) body.turnTowards(DT, x - 5, z);
    expect(body.facing).toBeCloseTo(Math.PI / 2);
    expect([body.position.x, body.position.z]).toEqual([x, z]);
    expect(body.turnSpeed).toBe(0);
  });

  it('reports bearings to its left as positive', () => {
    const { body } = setup();
    expect(body.bearingTo(-3, -3)).toBeCloseTo(Math.PI / 4);
    expect(body.bearingTo(3, -3)).toBeCloseTo(-Math.PI / 4);
    expect(Math.abs(body.bearingTo(0, 4))).toBeCloseTo(Math.PI);
    const turned = setup([], PROFILE, Math.PI / 2).body;
    expect(turned.bearingTo(-3, 0)).toBeCloseTo(0);
  });

  it('interpolates its facing the short way around', () => {
    const { body } = setup([], PROFILE, Math.PI - 0.01);
    body.turnTowards(DT, 1, 5);
    expect(body.facing).toBeGreaterThan(Math.PI);
    const halfway = body.facingAt(0.5);
    expect(halfway).toBeGreaterThan(Math.PI - 0.01);
    expect(halfway).toBeLessThan(body.facing);
  });

  it('steps aside a little when nudged, never through a wall', () => {
    const { body } = setup([wall(1, 0, 0.3, 10)]);
    body.nudge(-0.05, 0);
    expect(body.position.x).toBeCloseTo(-0.05);
    // However hard the push, one step moves it by a hand's width.
    body.nudge(-5, 0);
    expect(body.position.x).toBeCloseTo(-0.15);
    // Shoved at the wall again and again, it ends up touching it on the same side.
    for (let i = 0; i < 40; i += 1) body.nudge(5, 0);
    expect(body.position.x).toBeCloseTo(0.85 - PROFILE.radius);

    const wedged = setup([wall(-0.5, 0, 0.3, 10), wall(0.5, 0, 0.3, 10)]).body;
    wedged.nudge(0.3, 0);
    expect(wedged.position.x).toBe(0);
  });
});
