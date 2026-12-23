import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Bicycle } from '../../src/game/entities/Bicycle/Bicycle';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { RideSystem } from '../../src/game/systems/RideSystem';
import { createRandom } from '../../src/utils/createRandom';
import { actionsWith } from './actionsWith';

const DT = 1 / 60;
const BOUNDS = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 };
const HOME = { x: 0, z: 0, yaw: 0 };
const FORWARD = actionsWith({ moveY: 1 });
const FAST = actionsWith({ moveY: 1, sprint: true });
const { cruiseSpeed, sprintSpeed, mountRange, crashSpeed } = BICYCLE_CONFIG;

const box = (x: number, z: number, halfX: number, halfZ: number, maxY = 2, yaw = 0): Solid => ({
  kind: 'box',
  x,
  z,
  halfX,
  halfZ,
  yaw,
  minY: 0,
  maxY,
});

function riding(solids: readonly Solid[] = []) {
  const world = new CollisionWorld(solids, BOUNDS);
  const bicycle = new Bicycle(world, HOME);
  bicycle.mount();
  /** Rides for a while with the camera looking north, and reports the worst of it. */
  const run = (seconds: number, actions = FORWARD, cameraYaw = 0) => {
    let crashed = false;
    let fastestTurn = 0;
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      const before = bicycle.facing;
      bicycle.step(DT, actions, cameraYaw);
      crashed ||= bicycle.crashed;
      fastestTurn = Math.max(fastestTurn, Math.abs(bicycle.facing - before) / DT);
      const { x, y, z } = bicycle.position;
      const free = world.isCircleFree(
        x,
        z,
        PLAYER_CONFIG.radius,
        y + PLAYER_CONFIG.stepHeight,
        y + PLAYER_CONFIG.height,
      );
      if (!free) throw new Error(`Inside a solid at ${String(x)}, ${String(z)}`);
    }
    return { crashed, fastestTurn };
  };
  return { world, bicycle, run };
}

describe('riding the bicycle', () => {
  it('pedals up to its speed, faster with a sprint, and rolls out when left alone', () => {
    const { bicycle, run } = riding();
    run(0.5);
    expect(bicycle.speed).toBeCloseTo(BICYCLE_CONFIG.acceleration * 0.5, 1);
    run(3);
    expect(bicycle.speed).toBeCloseTo(cruiseSpeed);
    expect(bicycle.position.z).toBeLessThan(-12);
    expect(bicycle.position.x).toBeCloseTo(0);
    run(3, FAST);
    expect(bicycle.speed).toBeCloseTo(sprintSpeed);
    // Faster than anybody runs: that is the point of it.
    expect(sprintSpeed).toBeGreaterThan(PLAYER_CONFIG.sprintSpeed * 1.3);
    const crank = bicycle.crank;
    run(1, actionsWith({}));
    expect(bicycle.speed).toBeCloseTo(sprintSpeed - BICYCLE_CONFIG.coasting);
    // Nobody pedals while it coasts.
    expect(bicycle.crank).toBe(crank);
    run(3, actionsWith({}));
    expect(bicycle.speed).toBe(0);
    expect(bicycle.velocity.length()).toBe(0);
  });

  it('goes where the stick points, as seen by the camera', () => {
    const east = riding();
    east.run(3, actionsWith({ moveX: 1 }));
    expect(east.bicycle.position.x).toBeGreaterThan(8);
    const turned = riding();
    // The same push with the camera looking west goes north.
    turned.run(3, actionsWith({ moveX: 1 }), Math.PI / 2);
    expect(turned.bicycle.position.z).toBeLessThan(-8);
    expect(Math.abs(turned.bicycle.position.x)).toBeLessThan(4);
  });

  it('turns wider the faster it goes, slows down for a hairpin, and leans into the turn', () => {
    const slow = riding();
    slow.run(0.3);
    const { fastestTurn: tight } = slow.run(0.3, actionsWith({ moveX: -1 }));
    expect(tight).toBeGreaterThan(BICYCLE_CONFIG.fastTurnRate);
    expect(tight).toBeLessThanOrEqual(BICYCLE_CONFIG.slowTurnRate + 1e-6);

    const fast = riding();
    fast.run(4, FAST);
    const { fastestTurn: wide } = fast.run(0.2, actionsWith({ moveX: -1, sprint: true }));
    expect(wide).toBeLessThan(tight);
    expect(fast.bicycle.steering).toBeGreaterThan(0.5);
    expect(fast.bicycle.lean).toBeGreaterThan(0.05);
    // Asked to go back the way it came, it brakes before it comes round.
    fast.run(0.4, actionsWith({ moveY: -1, sprint: true }));
    expect(fast.bicycle.speed).toBeLessThan(sprintSpeed * 0.7);
    fast.run(4, actionsWith({ moveY: -1, sprint: true }));
    expect(fast.bicycle.velocity.z).toBeCloseTo(sprintSpeed);
    expect(fast.bicycle.lean).toBeCloseTo(0, 1);
  });

  it('crashes into a wall it meets head-on at speed, and stops dead in front of it', () => {
    const { bicycle, run } = riding([box(0, -14, 6, 0.3)]);
    const { crashed } = run(4, FAST);
    expect(crashed).toBe(true);
    expect(bicycle.speed).toBe(0);
    // The front wheel is short of the wall, not in it.
    expect(bicycle.position.z).toBeGreaterThan(-13.7 + BICYCLE_CONFIG.frontReach);
    expect(bicycle.position.z).toBeLessThan(-12.5);
    // Pushing on gets nowhere, and is no second crash.
    const before = bicycle.position.z;
    expect(run(1, FAST).crashed).toBe(false);
    expect(bicycle.position.z).toBeCloseTo(before, 1);
  });

  it('does not crash at a walking pace, or along a wall it only brushes', () => {
    const slow = riding([box(0, -2, 6, 0.3)]);
    expect(slow.run(2).crashed).toBe(false);
    expect(slow.bicycle.speed).toBeLessThan(crashSpeed);

    // A wall on the left, met at a shallow angle: it is turned along it and rides on.
    const brushing = riding([box(-1.4, -20, 0.3, 30)]);
    const steer = actionsWith({ moveY: 1, moveX: -0.25, sprint: true });
    expect(brushing.run(4, steer).crashed).toBe(false);
    expect(brushing.bicycle.position.z).toBeLessThan(-14);
    expect(brushing.bicycle.speed).toBeGreaterThan(3);
    expect(brushing.bicycle.position.x).toBeGreaterThan(-1.4 + 0.3 + 0.15);
  });

  it('rolls up a curb and down again, and drops off a ledge', () => {
    const { bicycle, run } = riding([box(0, -6, 3, 2, 0.2), box(0, -16, 3, 2, 0.9)]);
    run(1.2);
    expect(bicycle.position.y).toBeCloseTo(0.2);
    run(0.9);
    expect(bicycle.position.y).toBe(0);
    // Too high to roll up: it is a wall.
    run(3);
    expect(bicycle.position.y).toBe(0);
    expect(bicycle.position.z).toBeGreaterThan(-14);

    const high = riding([box(0, 0, 2, 2, 0.9)]);
    high.bicycle.position.y = 0.9;
    high.run(0.3);
    expect(high.bicycle.position.y).toBeCloseTo(0.9);
    high.run(2);
    expect(high.bicycle.position.y).toBe(0);
    expect(high.bicycle.position.z).toBeLessThan(-3);
  });

  it('never ends up inside anything, however it is ridden', () => {
    const random = createRandom(5);
    const solids = [
      box(4, -4, 1, 3),
      box(-5, 2, 2, 0.3, 2, 0.6),
      box(0, 9, 8, 0.3),
      box(-9, -6, 0.3, 6),
      box(7, 6, 1.5, 1.5, 0.25),
      { kind: 'cylinder', x: -2, z: -7, radius: 0.5, minY: 0, maxY: 3 } as const,
    ];
    const { bicycle, run } = riding(solids);
    let cameraYaw = 0;
    const visited = new Set<string>();
    for (let i = 0; i < 60 * 12; i += 1) {
      const actions = actionsWith({
        moveX: random() * 2 - 1,
        moveY: random() * 2 - 1,
        sprint: random() < 0.7,
      });
      cameraYaw = random() < 0.3 ? random() * Math.PI * 2 : cameraYaw;
      run(0.25, actions, cameraYaw);
      const { x, y, z } = bicycle.position;
      expect(Number.isFinite(x + y + z)).toBe(true);
      expect(Math.hypot(x, z)).toBeLessThan(40);
      visited.add(`${String(Math.round(x / 4))},${String(Math.round(z / 4))}`);
      // Kept from riding off for good, as the hedge round a hamlet does.
      if (Math.hypot(x, z) > 14) {
        bicycle.reset();
        bicycle.mount();
      }
    }
    // It got around, and was never wedged in one place.
    expect(visited.size).toBeGreaterThan(12);
  });

  it('lets the rider off on its left, or on its right where a wall is on the left', () => {
    const spot = new Vector3();
    const open = riding();
    open.run(1);
    open.bicycle.dismount(spot);
    expect(open.bicycle.ridden).toBe(false);
    expect(spot.x).toBeCloseTo(-BICYCLE_CONFIG.dismountOffset);
    expect(spot.z).toBeCloseTo(open.bicycle.position.z);
    expect(open.bicycle.speed).toBe(0);

    const walled = riding([box(-0.55, 0, 0.2, 4)]);
    walled.bicycle.dismount(spot);
    expect(spot.x).toBeCloseTo(BICYCLE_CONFIG.dismountOffset);

    // In a gap as wide as the rider there is only the spot they are on.
    const narrow = riding([box(-0.55, 0, 0.2, 4), box(0.55, 0, 0.2, 4)]);
    narrow.bicycle.dismount(spot);
    expect([spot.x, spot.z]).toEqual([0, 0]);
  });

  it('goes back to where it belongs on a reset, without a rider', () => {
    const { bicycle, run } = riding();
    run(2, FAST);
    bicycle.reset();
    expect([bicycle.position.x, bicycle.position.z, bicycle.facing]).toEqual([0, 0, 0]);
    expect([bicycle.ridden, bicycle.speed]).toEqual([false, 0]);
    expect(bicycle.previousPosition.equals(bicycle.position)).toBe(true);
    // Parked, it stays put whatever is pressed elsewhere.
    bicycle.rest();
    expect(bicycle.position.z).toBe(0);
  });
});

describe('the player and the bicycle', () => {
  function setup(solids: readonly Solid[] = [], placement: typeof HOME | null = HOME) {
    const world = new CollisionWorld(solids, BOUNDS);
    const player = new PlayerController(world, { x: 3, y: 0, z: 0, yaw: 0 });
    const ride = new RideSystem(world, placement, player);
    const run = (seconds: number, actions = FORWARD): boolean => {
      let crashed = false;
      for (let i = 0; i < Math.round(seconds / DT); i += 1) {
        if (!ride.riding) player.step(DT, actions, 0);
        crashed = ride.update(DT, actions, 0) || crashed;
      }
      return crashed;
    };
    return { world, player, ride, run };
  }

  it('can be got onto from close by only, and not twice', () => {
    const { player, ride } = setup();
    expect([ride.riding, ride.canMount(player.position), ride.mount()]).toEqual([
      false,
      false,
      false,
    ]);
    player.position.x = mountRange - 0.1;
    expect(ride.canMount(player.position)).toBe(true);
    // Not from a ledge above it.
    expect(ride.canMount({ x: 1, y: 0.9, z: 0 })).toBe(false);
    expect(ride.mount()).toBe(true);
    expect(ride.riding).toBe(true);
    expect(player.position.x).toBe(0);
    expect([ride.canMount(player.position), ride.mount()]).toEqual([false, false]);
  });

  it('takes the player along: same place, same speed, same heading', () => {
    const { player, ride, run } = setup();
    player.position.x = 1;
    ride.mount();
    run(2, actionsWith({ moveX: 1, sprint: true }));
    const bicycle = ride.bicycle;
    expect(player.position.equals(bicycle?.position ?? new Vector3(NaN))).toBe(true);
    expect(player.horizontalSpeed).toBeCloseTo(bicycle?.speed ?? NaN);
    expect(player.horizontalSpeed).toBeGreaterThan(PLAYER_CONFIG.sprintSpeed);
    expect(player.facing).toBeCloseTo(-Math.PI / 2);
    expect(player.grounded).toBe(true);
    expect(ride.distance).toBeGreaterThan(8);
    // One step back, for whoever draws the player between two steps.
    expect(player.previousPosition.distanceTo(player.position)).toBeCloseTo(
      player.horizontalSpeed * DT,
    );
  });

  it('puts the player beside it when they get off, at rest, and leaves it there', () => {
    const { player, ride, run } = setup();
    player.position.x = 1;
    ride.mount();
    run(2);
    const at = ride.bicycle?.position.clone() ?? new Vector3();
    ride.dismount();
    expect(ride.riding).toBe(false);
    expect(player.position.x).toBeCloseTo(at.x - BICYCLE_CONFIG.dismountOffset);
    expect(player.horizontalSpeed).toBe(0);
    run(1, actionsWith({ moveX: 1 }));
    expect(ride.bicycle?.position.equals(at)).toBe(true);
    expect(player.position.x).toBeGreaterThan(at.x + 1);
    // Getting off twice is nothing.
    ride.dismount();
    expect(ride.riding).toBe(false);
  });

  it('reports a crash, once', () => {
    const { player, ride, run } = setup([box(0, -14, 6, 0.3)]);
    player.position.x = 1;
    ride.mount();
    expect(run(4, FAST)).toBe(true);
    expect(run(0.5, FAST)).toBe(false);
    ride.halt();
    expect(player.position.z).toBeGreaterThan(-13.7);
  });

  it('rings its bell from the saddle, not twice in the same breath', () => {
    const { player, ride, run } = setup();
    expect(ride.ring()).toBe(false);
    player.position.x = 1;
    ride.mount();
    expect(ride.sinceBell).toBe(Infinity);
    expect([ride.ring(), ride.ring()]).toEqual([true, false]);
    expect(ride.sinceBell).toBe(0);
    run(BICYCLE_CONFIG.bellCooldown + DT, actionsWith({}));
    expect(ride.ring()).toBe(true);
  });

  it('is back at its place after a reset, and counts the reset cooldown while riding', () => {
    const { player, ride, run } = setup();
    player.position.x = 1;
    expect(player.tryReset()).toBe(true);
    player.position.set(1, 0, 0);
    ride.mount();
    expect(player.tryReset()).toBe(false);
    run(PLAYER_CONFIG.resetCooldown + 0.1, FAST);
    expect(player.tryReset()).toBe(true);
    ride.reset();
    expect([ride.riding, ride.distance, ride.bicycle?.position.z]).toEqual([false, 0, 0]);
    const info: Record<string, number | string | boolean> = {};
    ride.describe(info);
    expect(info).toEqual({ riding: false, 'bicycle.x': 0, 'bicycle.z': 0, 'bicycle.speed': 0 });
  });

  it('is simply not there in an area without one', () => {
    const { player, ride, run } = setup([], null);
    expect([ride.bicycle, ride.riding, ride.canMount(player.position), ride.mount()]).toEqual([
      null,
      false,
      false,
      false,
    ]);
    expect(run(0.2)).toBe(false);
    ride.dismount();
    ride.halt();
    ride.reset();
    const info: Record<string, number | string | boolean> = {};
    ride.describe(info);
    expect(info).toEqual({ riding: false });
  });
});
