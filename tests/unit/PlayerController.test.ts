import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { PlayerController, type SpawnPoint } from '../../src/game/entities/Player/PlayerController';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { actionsWith } from './actionsWith';

const DT = 1 / 60;
const SPAWN: SpawnPoint = { x: 0, y: 0, z: 0, yaw: 0 };
const BOUNDS = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const DIAGONAL = Math.SQRT1_2;

function box(x: number, z: number, size: number, maxY: number, minY = 0, yaw = 0): Solid {
  return { kind: 'box', x, z, halfX: size / 2, halfZ: size / 2, yaw, minY, maxY };
}

function setup(solids: Solid[] = [], spawn = SPAWN) {
  const player = new PlayerController(new CollisionWorld(solids, BOUNDS), spawn);
  const run = (seconds: number, actions: Partial<PlayerActions> = {}, yaw = 0): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1)
      player.step(DT, actionsWith(actions), yaw);
  };
  return { player, run };
}

describe('walking', () => {
  it('accelerates to walking and sprinting speed and stops again', () => {
    const { player, run } = setup();
    run(DT, { moveY: 1 });
    expect(player.horizontalSpeed).toBeCloseTo(PLAYER_CONFIG.acceleration * DT);
    run(1, { moveY: 1 });
    expect(player.horizontalSpeed).toBeCloseTo(PLAYER_CONFIG.walkSpeed);
    run(1, { moveY: 1, sprint: true });
    expect(player.horizontalSpeed).toBeCloseTo(PLAYER_CONFIG.sprintSpeed);
    run(0.5);
    expect(player.horizontalSpeed).toBe(0);
  });

  it('is exactly as fast on diagonals', () => {
    const straight = setup();
    straight.run(1, { moveY: 1 });
    const diagonal = setup();
    diagonal.run(1, { moveX: DIAGONAL, moveY: DIAGONAL });
    expect(diagonal.player.position.length()).toBeCloseTo(straight.player.position.length());
  });

  it.each([
    [0, 0, -1],
    [Math.PI / 2, -1, 0],
    [Math.PI, 0, 1],
    [-Math.PI / 2, 1, 0],
  ])('moves forward along camera yaw %f', (yaw, x, z) => {
    const { player, run } = setup();
    run(1, { moveY: 1 }, yaw);
    const { position } = player;
    expect(position.x / position.length()).toBeCloseTo(x);
    expect(position.z / position.length()).toBeCloseTo(z);
    expect(Math.cos(player.facing - yaw)).toBeCloseTo(1);
  });

  it('strafes to the right of the camera and turns with a limited rate', () => {
    const { player, run } = setup();
    run(DT, { moveX: 1 });
    expect(player.facing).toBeCloseTo(-PLAYER_CONFIG.turnRate * DT);
    run(1, { moveX: 1 });
    expect(player.position.x).toBeGreaterThan(2);
    expect(player.position.z).toBeCloseTo(0);
    expect(player.facing).toBeCloseTo(-Math.PI / 2);
  });
});

describe('jumping', () => {
  const airborneSteps = (jumps: number[], seconds = 2): boolean[] => {
    const { player } = setup();
    return Array.from({ length: Math.round(seconds / DT) }, (_, step) => {
      player.step(DT, actionsWith({ jumpPressed: jumps.includes(step) }), 0);
      return !player.grounded;
    });
  };
  const countJumps = (airborne: boolean[]): number =>
    airborne.filter((inAir, i) => inAir && !airborne[i - 1]).length;

  it('rises to about a meter and lands', () => {
    const { player, run } = setup();
    let peak = 0;
    run(DT, { jumpPressed: true });
    while (!player.grounded) {
      run(DT);
      peak = Math.max(peak, player.position.y);
    }
    expect(peak).toBeGreaterThan(0.95);
    expect(peak).toBeLessThan(1.2);
    expect(player.position.y).toBe(0);
  });

  it('allows no second jump in the air', () => {
    expect(countJumps(airborneSteps([0]))).toBe(1);
    expect(countJumps(airborneSteps([0, 10, 20]))).toBe(1);
  });

  it('remembers a press shortly before landing, but not for long', () => {
    const landing = airborneSteps([0]).indexOf(false);
    const bufferSteps = Math.floor(PLAYER_CONFIG.jumpBuffer / DT);
    const early = airborneSteps([0, landing - bufferSteps + 2]);
    expect(early.lastIndexOf(true)).toBeGreaterThan(landing + 10);
    const tooEarly = airborneSteps([0, landing - bufferSteps - 3]);
    expect(tooEarly.lastIndexOf(true)).toBeLessThan(landing);
  });

  it('forgets a remembered press when told to', () => {
    const landing = airborneSteps([0]).indexOf(false);
    const press = landing - Math.floor(PLAYER_CONFIG.jumpBuffer / DT) + 2;
    const jumpsAfter = (forget: boolean): number => {
      const { player } = setup();
      const airborne: boolean[] = [];
      for (let step = 0; step < 2 / DT; step += 1) {
        player.step(DT, actionsWith({ jumpPressed: step === 0 || step === press }), 0);
        if (forget && step === press) player.cancelBufferedJump();
        airborne.push(!player.grounded);
      }
      return countJumps(airborne);
    };
    expect(jumpsAfter(false)).toBe(2);
    expect(jumpsAfter(true)).toBe(1);
  });

  it('forgives a jump just after leaving a ledge, but not a late one', () => {
    const heightAfterLateJump = (delay: number): number => {
      const { player, run } = setup([box(0, 0, 2, 2)], { ...SPAWN, y: 2 });
      while (player.grounded) run(DT, { moveY: 1 });
      run(delay, { moveY: 1 });
      run(DT, { moveY: 1, jumpPressed: true });
      return player.velocity.y;
    };
    expect(heightAfterLateJump(PLAYER_CONFIG.coyoteTime - 3 * DT)).toBeGreaterThan(5);
    expect(heightAfterLateJump(PLAYER_CONFIG.coyoteTime + 2 * DT)).toBeLessThan(0);
  });

  it('bumps its head on a ceiling', () => {
    const ceiling = 2;
    const { player, run } = setup([box(0, 0, 4, 3, ceiling)]);
    run(DT, { jumpPressed: true });
    let peak = 0;
    while (!player.grounded) {
      run(DT);
      peak = Math.max(peak, player.position.y);
    }
    expect(peak + PLAYER_CONFIG.height).toBeLessThanOrEqual(ceiling);
    expect(peak).toBeGreaterThan(0.4);
  });
});

describe('collision', () => {
  const { radius } = PLAYER_CONFIG;

  it('stops in front of a wall, even when sprinting', () => {
    const { player, run } = setup([box(0, -5, 2, 3)]);
    run(3, { moveY: 1, sprint: true });
    expect(player.position.z).toBeCloseTo(-4 + radius, 3);
  });

  it('slides along a wall that is hit at an angle', () => {
    const { player, run } = setup([box(0, -21, 40, 3)]);
    run(3, { moveX: DIAGONAL, moveY: DIAGONAL });
    expect(player.position.z).toBeCloseTo(-1 + radius, 3);
    expect(player.position.x).toBeGreaterThan(5);
  });

  it('slides off a rotated box and a post instead of sticking', () => {
    const rotated = setup([box(0, -3, 2, 3, 0, 0.5)]);
    rotated.run(4, { moveY: 1 });
    expect(rotated.player.position.z).toBeLessThan(-5);

    const post: Solid = { kind: 'cylinder', x: 0.05, z: -3, radius: 0.3, minY: 0, maxY: 3 };
    const round = setup([post]);
    round.run(4, { moveY: 1 });
    expect(round.player.position.z).toBeLessThan(-5);
  });

  it('walks up and down low steps without leaving the ground', () => {
    const { player, run } = setup([box(0, -3, 2, 0.25)]);
    let peak = 0;
    for (let i = 0; i < 180; i += 1) {
      run(DT, { moveY: 1 });
      expect(player.grounded).toBe(true);
      peak = Math.max(peak, player.position.y);
    }
    expect(peak).toBe(0.25);
    expect(player.position.y).toBe(0);
  });

  it('needs a jump for higher ledges and can stand on them', () => {
    const crate = box(0, -2.5, 2, 0.9);
    const walking = setup([crate]);
    walking.run(2, { moveY: 1 });
    expect(walking.player.position.y).toBe(0);

    const jumping = setup([crate]);
    jumping.run(0.2, { moveY: 1 });
    jumping.run(DT, { moveY: 1, jumpPressed: true });
    jumping.run(0.55, { moveY: 1 });
    expect(jumping.player.position.y).toBe(0.9);
    expect(jumping.player.grounded).toBe(true);
  });

  it('slides past the lip of a wall while jumping right next to it', () => {
    const wall = box(0, -1.4, 2, 2);
    const lip = box(0, -1.4, 2.16, 2.12, 2);
    const { player, run } = setup([wall, lip]);
    run(0.5, { moveY: 1 });
    run(DT, { moveY: 1, jumpPressed: true });
    let peak = 0;
    while (!player.grounded) {
      const { y, z } = player.position;
      if (y + PLAYER_CONFIG.height > 2 && y < 2) {
        expect(z).toBeGreaterThanOrEqual(-0.32 + radius - 1e-6);
      }
      peak = Math.max(peak, y);
      run(DT, { moveY: 1 });
    }
    expect(peak).toBeGreaterThan(0.95);
  });

  it('does not drop into gaps that are narrower than the body', () => {
    for (const gap of [0.4, 0.5, 0.6]) {
      const offset = 1 + gap / 2;
      const { player, run } = setup([box(-offset, 0, 2, 1), box(offset, 0, 2, 1)], {
        ...SPAWN,
        y: 1.5,
      });
      run(1);
      expect(player.position.y).toBe(1);
      run(1, { moveX: 1 });
      expect(player.position.x).toBeGreaterThan(1);
    }
  });

  it('stays put rather than squeezing through a gap that is too narrow', () => {
    const { player, run } = setup([box(-1.25, -3, 2, 3), box(1.25, -3, 2, 3)]);
    run(3, { moveY: 1, sprint: true });
    expect(player.position.z).toBeGreaterThan(-2.2);
    run(1, { moveY: -1 });
    expect(player.position.z).toBeGreaterThan(-0.5);
  });
});

describe('reset', () => {
  it('returns to the spawn at rest and has a cooldown', () => {
    const spawn: SpawnPoint = { x: 3, y: 0, z: 4, yaw: 1 };
    const { player, run } = setup([], spawn);
    run(1, { moveY: 1, sprint: true });
    run(DT, { jumpPressed: true });
    expect(player.tryReset()).toBe(true);
    expect(player.position).toMatchObject({ x: 3, y: 0, z: 4 });
    expect(player.previousPosition).toMatchObject({ x: 3, y: 0, z: 4 });
    expect(player.velocity.length()).toBe(0);
    expect([player.facing, player.grounded]).toEqual([1, true]);

    run(PLAYER_CONFIG.resetCooldown - 0.1, { moveY: 1 });
    expect(player.tryReset()).toBe(false);
    run(0.2);
    expect(player.tryReset()).toBe(true);
  });
});
