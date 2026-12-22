import { describe, expect, it } from 'vitest';
import { DOG_PROFILES } from '../../src/data/dogs';
import { DogBody } from '../../src/game/entities/Dog/DogBody';
import { DogNavigator } from '../../src/game/entities/Dog/DogNavigator';
import type { Waypoint } from '../../src/game/navigation/NavGraph';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { NavigationSystem } from '../../src/game/systems/NavigationSystem';

const DT = 1 / 60;
const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const PROFILE = DOG_PROFILES.vang;
const ARRIVE = 0.3;

function box(x: number, z: number, sizeX: number, sizeZ: number): Solid {
  return { kind: 'box', x, z, halfX: sizeX / 2, halfZ: sizeZ / 2, yaw: 0, minY: 0, maxY: 2 };
}

// A wall along X from -6 to 6 with a waypoint off each end and one on either side, and a block
// that nothing can get into.
const WALL = box(0, 0, 12, 0.4);
const BLOCK = box(0, 9, 3, 3);
const WAYPOINTS: Waypoint[] = [
  { id: 'west', x: -8, z: 0 },
  { id: 'east', x: 8, z: 0 },
  { id: 'north', x: 0, z: -5 },
  { id: 'south', x: 0, z: 5 },
];
const OPTIONS = {
  radius: PROFILE.radius,
  height: PROFILE.height,
  stepHeight: 0.12,
  area: { minX: -12, maxX: 12, minZ: -12, maxZ: 12 },
  maxLinkLength: 12,
};

/**
 * A dog body led by a navigator from (2, -3), north of the wall. `hidden` is in the body's way
 * without the navigation knowing of it.
 */
function setup(hidden: Solid[] = []) {
  const known = [WALL, BLOCK];
  const navigator = new DogNavigator(
    new NavigationSystem(new CollisionWorld(known, BOUNDS), WAYPOINTS, OPTIONS),
  );
  const body = new DogBody(new CollisionWorld([...known, ...hidden], BOUNDS), PROFILE, 2, -3, 0);
  const goal = { x: 2, z: 3 };
  let walked = 0;
  const step = (): void => {
    const { x, z } = body.position;
    navigator.travelTo(goal.x, goal.z, ARRIVE);
    navigator.update(DT, x, z);
    if (navigator.status === 'moving') {
      const standOff = navigator.isOnLastLeg ? 0 : null;
      body.moveTowards(DT, navigator.targetX, navigator.targetZ, PROFILE.runSpeed, standOff);
    } else {
      body.halt(DT);
    }
    walked += Math.hypot(body.position.x - x, body.position.z - z);
    // Never inside the wall.
    const inWall = Math.abs(body.position.x) < 6 && Math.abs(body.position.z) < 0.2 + 0.3;
    if (inWall) throw new Error(`In the wall at ${String(body.position.x)}`);
  };
  /** Steps until the status is the given one and returns the seconds that took. */
  const until = (status: DogNavigator['status'], limit = 30): number => {
    let seconds = 0;
    do {
      step();
      seconds += DT;
      if (seconds > limit) throw new Error(`Still ${navigator.status} instead of ${status}`);
    } while (navigator.status !== status);
    return seconds;
  };
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) step();
  };
  const distanceTo = (x: number, z: number): number =>
    Math.hypot(body.position.x - x, body.position.z - z);
  return { navigator, body, goal, step, until, run, distanceTo, walked: () => walked };
}

describe('DogNavigator', () => {
  it('goes nowhere until it is given a goal', () => {
    const navigator = setup().navigator;
    navigator.update(DT, 0, 0);
    expect(navigator.status).toBe('idle');
  });

  it('leads around a wall to a goal behind it', () => {
    const { navigator, goal, until, distanceTo, walked } = setup();
    until('moving', 0.1);
    expect([navigator.targetX, navigator.targetZ, navigator.isOnLastLeg]).toEqual([8, 0, false]);

    until('arrived');
    expect(distanceTo(goal.x, goal.z)).toBeLessThanOrEqual(ARRIVE);
    // By way of the waypoint it is 13.4 m, plus the room it takes to turn at speed.
    expect(walked()).toBeGreaterThan(13);
    expect(walked()).toBeLessThan(14.5);
  });

  it('heads straight for the goal as soon as nothing is in between', () => {
    const { navigator, goal, step, distanceTo } = setup();
    goal.x = 10;
    goal.z = 2;
    step();
    expect(navigator.isOnLastLeg).toBe(false);
    for (let i = 0; i < 300 && !navigator.isOnLastLeg; i += 1) step();
    // Long before the waypoint off the end of the wall.
    expect(navigator.isOnLastLeg).toBe(true);
    expect(distanceTo(8, 0)).toBeGreaterThan(1.5);
    expect([navigator.targetX, navigator.targetZ]).toEqual([10, 2]);
  });

  it('stops as close as it gets to a goal that cannot be reached', () => {
    const { navigator, goal, until, run, distanceTo } = setup();
    goal.x = 0;
    goal.z = 9;
    until('blocked');
    // The waypoint south of the wall is the nearest to the block.
    expect(distanceTo(0, 5)).toBeLessThan(0.5);
    run(3);
    expect(navigator.status).toBe('blocked');
    expect(distanceTo(0, 5)).toBeLessThan(0.5);
  });

  it('follows a goal that moves, and keeps to its side of the wall while the goal dithers', () => {
    const { navigator, body, goal, step, until, distanceTo } = setup();
    goal.x = -0.2;
    goal.z = 3;
    // Slightly nearer to the west end now, then to the east end, and so on.
    let turns = 0;
    let heading = 0;
    for (let i = 0; i < 90; i += 1) {
      goal.x = i % 20 < 10 ? -2.2 : -1.8;
      step();
      const now = Math.sign(navigator.targetX);
      if (heading !== 0 && now !== heading) turns += 1;
      heading = now;
    }
    expect(turns).toBe(0);

    // The goal runs off along the far side of the wall; the dog still gets to it.
    for (let i = 0; i < 240; i += 1) {
      goal.x = Math.max(goal.x - 2 * DT, -5);
      step();
    }
    until('arrived');
    expect(distanceTo(goal.x, goal.z)).toBeLessThanOrEqual(ARRIVE);
    expect(body.position.z).toBeGreaterThan(0);
  });

  it('takes another way when something it did not know of is in its way', () => {
    // A fence across the way to the east end of the wall.
    const { navigator, goal, until, distanceTo } = setup([box(8, -2, 6, 0.4)]);
    until('moving', 0.1);
    expect(navigator.targetX).toBe(8);
    until('arrived', 40);
    expect(distanceTo(goal.x, goal.z)).toBeLessThanOrEqual(ARRIVE);
  });

  it('gives up when no way works, until the goal moves somewhere else', () => {
    // Fenced in on all sides.
    const pen = [
      box(2, -1.5, 4, 0.3),
      box(2, -4.5, 4, 0.3),
      box(0.2, -3, 0.3, 3),
      box(3.8, -3, 0.3, 3),
    ];
    const { navigator, body, goal, until, run, distanceTo } = setup(pen);
    expect(until('blocked')).toBeLessThan(12);
    const stuckAt = body.position.clone();
    run(3);
    expect(navigator.status).toBe('blocked');
    expect(body.position.distanceTo(stuckAt)).toBeLessThan(0.05);

    // A goal inside the pen can be reached.
    goal.x = 2.6;
    goal.z = -3.6;
    until('arrived');
    expect(distanceTo(goal.x, goal.z)).toBeLessThanOrEqual(ARRIVE);
  });

  it('starts every journey afresh', () => {
    const { navigator, goal, until, step } = setup();
    until('arrived');
    navigator.stop();
    expect([navigator.status, navigator.route.remaining]).toEqual(['idle', 0]);
    goal.x = 4;
    goal.z = -4;
    step();
    expect(navigator.status).toBe('moving');
    until('arrived');
  });

  it('does not count as arrived at a goal that has moved a little out of reach', () => {
    const { navigator, goal, until, step, distanceTo } = setup();
    until('arrived');
    // Less far than a goal has to move to be planned for at once, but further than arriving takes.
    goal.z += 1.2;
    step();
    expect(navigator.status).toBe('moving');
    until('arrived');
    expect(distanceTo(goal.x, goal.z)).toBeLessThanOrEqual(ARRIVE + 0.01);

    // A goal that only shifts within reach is still where the dog is.
    goal.x += 0.1;
    step();
    expect(navigator.status).toBe('arrived');
  });
});
