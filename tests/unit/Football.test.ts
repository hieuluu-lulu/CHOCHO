import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BALL, FOOTBALL_CONFIG, GOAL } from '../../src/data/football';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import { Ball } from '../../src/game/pastimes/football/Ball';
import { Football } from '../../src/game/pastimes/football/Football';
import { GoalFrame } from '../../src/game/pastimes/football/GoalFrame';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { addBambooGoal } from '../../src/game/world/kit/playground';
import { addVolleyballNet } from '../../src/game/world/kit/villageHall';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createRandom } from '../../src/utils/createRandom';
import { actionsWith } from './actionsWith';

const DT = 1 / 60;
const FIELD = { x: 0, north: -9.6, south: 9.6, halfWidth: 5.6 };
const BOUNDS = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };

/** A world with one goal, or whatever else is built into it. */
function worldWith(build: (world: WorldBuilder) => void): CollisionWorld {
  const builder = new WorldBuilder();
  build(builder);
  return new CollisionWorld(builder.solids, BOUNDS);
}

/** Runs, and jumps all the while if asked to, from a spot towards another for some seconds. */
function runInto(
  world: CollisionWorld,
  from: readonly [number, number],
  to: readonly [number, number],
  jump = false,
): Vector3 {
  const player = new PlayerController(world, { x: from[0], y: 0, z: from[1], yaw: 0 });
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dz);
  for (let step = 0; step < 3 / DT; step += 1) {
    const jumpPressed = jump && player.grounded;
    const input = { moveX: dx / length, moveY: -dz / length, sprint: true, jumpPressed };
    player.step(DT, actionsWith(input), 0);
  }
  return player.position;
}

describe('the net of a goal', () => {
  // Its mouth faces north, towards -Z; the net is behind it, to the south.
  const world = worldWith((builder) => {
    addBambooGoal(builder, {});
  });

  it.each([false, true])('lets nobody through from in front (jumping: %s)', (jump) => {
    for (const x of [-1.2, 0, 1.2]) {
      const end = runInto(world, [x, -4], [x, 6], jump);
      expect(end.z, `from x = ${String(x)}`).toBeLessThan(GOAL.depth);
    }
  });

  it.each([false, true])('nor from behind, nor over it (jumping: %s)', (jump) => {
    for (const x of [-1.2, 0, 1.2]) {
      const end = runInto(world, [x, 5], [x, -6], jump);
      expect(end.z).toBeGreaterThan(GOAL.depth);
      expect(end.y).toBeLessThan(1.4);
    }
  });

  it('nor from the side', () => {
    for (const side of [-1, 1]) {
      const end = runInto(world, [side * 5, 0.6], [side * -5, 0.6]);
      expect(end.x * side).toBeGreaterThan(GOAL.width / 2);
    }
  });

  it('leaves the goal itself open, and the way round it', () => {
    const { radius, height } = PLAYER_CONFIG;
    expect(world.isCircleFree(0, -0.4, radius, 0.3, height)).toBe(true);
    expect(world.isCircleFree(0, GOAL.depth + radius + 0.05, radius, 0.3, height)).toBe(true);
  });
});

describe('the net of the village hall', () => {
  it('is gone round, not through', () => {
    const world = worldWith((builder) => {
      addVolleyballNet(builder, {});
    });
    for (const jump of [false, true]) {
      expect(runInto(world, [0, -3], [0, 5], jump).z).toBeLessThan(0);
      expect(runInto(world, [1, 3], [1, -5], jump).z).toBeGreaterThan(0);
    }
    expect(runInto(world, [4.4, -3], [4.4, 5]).z).toBeGreaterThan(3);
  });
});

describe('the ball', () => {
  const goal = new GoalFrame(0, 0, 1);
  const shoot = (from: Vector3, velocity: Vector3, seconds = 3) => {
    const ball = new Ball([goal], []);
    ball.position.copy(from);
    ball.velocity.copy(velocity);
    const met = new Set<string>();
    let scored = false;
    for (let step = 0; step < seconds / DT; step += 1) {
      const touch = ball.update(DT);
      if (touch) met.add(touch);
      scored ||= goal.holds(ball.position);
      expect(ball.position.y).toBeGreaterThanOrEqual(BALL.radius - 1e-9);
    }
    return { ball, met, scored };
  };

  it('is held by the net, however hard it comes', () => {
    for (const speed of [6, 12, 20, 30])
      for (const x of [-1.4, 0, 1.4])
        for (const lift of [0, 2, 4]) {
          const { ball, met, scored } = shoot(
            new Vector3(x, 0.3, -5),
            new Vector3(0, speed > 12 ? lift * 0.6 : lift, speed),
          );
          const at = `${String(speed)} m/s, x ${String(x)}, lift ${String(lift)}`;
          expect(scored, at).toBe(true);
          expect(met.has('net') || ball.position.z < GOAL.depth, at).toBe(true);
          expect(ball.position.z, at).toBeLessThan(GOAL.depth + 0.05);
          expect(Math.abs(ball.position.x), at).toBeLessThan(GOAL.width / 2);
        }
  });

  it('does not go in from behind or from the side', () => {
    const behind = shoot(new Vector3(0.4, 0.3, 5), new Vector3(0, 1, -12));
    expect([behind.scored, behind.ball.position.z > 0]).toEqual([false, true]);
    const side = shoot(new Vector3(4, 0.3, 0.4), new Vector3(-12, 0.5, 0));
    expect([side.scored, side.ball.position.x > GOAL.width / 2]).toEqual([false, true]);
  });

  it('comes back off a post and off the bar', () => {
    const post = shoot(new Vector3(GOAL.width / 2, 0.3, -4), new Vector3(0, 0, 14), 1);
    expect([post.met.has('post'), post.scored]).toEqual([true, false]);
    expect(post.ball.position.z).toBeLessThan(0);
    const bar = shoot(new Vector3(0, GOAL.height - 0.05, -0.8), new Vector3(0, 0.3, 14), 0.3);
    expect([bar.met.has('post'), bar.scored]).toEqual([true, false]);
  });

  it('comes to rest, and stops before it reaches an animal', () => {
    const duck = { x: 0, z: -6 };
    const ball = new Ball([], [duck]);
    ball.put(0, 0);
    ball.kick(0.01, 2, -14);
    let nearest = Infinity;
    for (let step = 0; step < 8 / DT; step += 1) {
      ball.update(DT);
      nearest = Math.min(nearest, Math.hypot(ball.position.x - duck.x, ball.position.z - duck.z));
    }
    expect(nearest).toBeGreaterThanOrEqual(BALL.animals - 1e-6);
    expect(ball.speed).toBe(0);
  });
});

/** Somebody on the field who runs where they are told, at a speed. */
class Runner {
  readonly position = new Vector3(0, 0, 5);
  facing = 0;
  horizontalSpeed = 0;
  face(facing: number): void {
    this.facing = facing;
  }
  carry(): void {
    throw new Error('Nobody is carried here');
  }
  placeAt(position: Vector3, facing: number): void {
    this.position.copy(position);
    this.facing = facing;
  }
  run(x: number, z: number, speed: number): void {
    const [dx, dz] = [x - this.position.x, z - this.position.z];
    const length = Math.hypot(dx, dz);
    const step = Math.min(speed * DT, length);
    if (length > 1e-6) {
      this.facing = Math.atan2(-dx, -dz);
      this.position.x += (dx / length) * step;
      this.position.z += (dz / length) * step;
    }
    this.horizontalSpeed = length > step ? speed : 0;
  }
}

function onTheField(seed = 3) {
  const heard: PastimeEvent[] = [];
  const game = new Football(FIELD, [], createRandom(seed), (event) => heard.push(event));
  const runner = new Runner();
  const step = (act?: () => void): void => {
    act?.();
    game.update(DT, runner);
  };
  const count = (event: PastimeEvent): number => heard.filter((each) => each === event).length;
  return { game, runner, step, heard, count };
}

/** Plays as somebody would: gets the ball, runs up to a distance, turns to a corner, shoots. */
function playMatch(seed: number, { shootsFrom = 6, speed = 5.2, corner = 0.5 } = {}) {
  const field = onTheField(seed);
  const { game, runner, step } = field;
  game.interact(runner);
  let [seconds, kicks] = [0, 0];
  const lines = new Set<string>();
  while (game.active && seconds < 400) {
    step(() => {
      const { x, z } = game.ball.position;
      const mine = Math.hypot(x - runner.position.x, z - runner.position.z) < 1;
      if (!mine) runner.run(x, z, speed);
      else if (runner.position.z - FIELD.north > shootsFrom) runner.run(0, FIELD.north, speed);
      else {
        runner.facing = (kicks % 2 ? 1 : -1) * corner;
        const before = field.count('kick');
        game.interact(runner);
        if (field.count('kick') > before) kicks += 1;
      }
    });
    lines.add(game.line);
    seconds += DT;
    const { minX, maxX, minZ, maxZ } = game.range;
    for (const kid of game.kids) {
      expect(kid.x).toBeGreaterThan(minX - 0.7);
      expect(kid.x).toBeLessThan(maxX + 0.7);
      expect(kid.z).toBeGreaterThan(minZ - 0.7);
      expect(kid.z).toBeLessThan(maxZ + 0.7);
      expect(kid.awayFrom(runner.position.x, runner.position.z)).toBeGreaterThan(0.6);
    }
  }
  return { ...field, seconds, kicks, lines };
}

describe('a game of football', () => {
  it('is joined on the field, on foot, and left by walking away', () => {
    const { game, runner, step, count } = onTheField();
    expect(game.distanceFrom(new Vector3(20, 0, 0), false)).toBe(Infinity);
    expect(game.distanceFrom(runner.position, true)).toBe(Infinity);
    expect(game.distanceFrom(runner.position, false)).toBeLessThan(2);
    expect([game.action, game.active]).toEqual(['join', false]);
    game.interact(runner);
    expect([game.line, game.action, game.count, game.total]).toEqual(['ready', null, 0, 0]);
    for (let i = 0; i < (FOOTBALL_CONFIG.ready + 0.1) / DT; i += 1) step();
    expect([game.line, game.action, count('whistle')]).toEqual(['play', 'kick', 1]);
    runner.position.x = 20;
    step();
    expect(game.active).toBe(false);
  });

  it('gives the ball to whoever runs into it, and it stays at their feet', () => {
    const { game, runner, step, count } = onTheField();
    game.interact(runner);
    runner.position.set(0, 0, 1.2);
    for (let i = 0; i < (FOOTBALL_CONFIG.ready + 0.05) / DT; i += 1) step();
    for (let i = 0; i < 0.4 / DT; i += 1)
      step(() => {
        runner.run(0, 0, 6);
      });
    expect(count('touch')).toBe(1);
    // Off with it to the side, faster than Tèo can follow: it rolls along just ahead.
    for (let i = 0; i < 0.8 / DT; i += 1) {
      step(() => {
        runner.run(-5, 3, 6);
      });
      const { x, z } = game.ball.position;
      expect(Math.hypot(x - runner.position.x, z - runner.position.z)).toBeLessThan(1.5);
    }
    expect(game.ball.position.x).toBeLessThan(-3.5);
  });

  it('is won by whoever shoots for the corners, against a keeper who saves some', () => {
    const games = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => playMatch(seed));
    const won = games.filter(({ count }) => count('won') === 1);
    const all = games.reduce((sum, { count }) => sum + count('goal'), 0);
    const saves = games.reduce((sum, { count }) => sum + count('save'), 0);
    for (const { count, lines, seconds } of games) {
      expect(count('won') + count('lost')).toBe(1);
      expect(seconds).toBeLessThan(400);
      expect(lines).toContain('play');
    }
    expect(won.length).toBeGreaterThanOrEqual(5);
    expect(all).toBeGreaterThan(15);
    expect(saves).toBeGreaterThan(3);
  });

  it('is lost by whoever only stands there', () => {
    const { game, runner, step, count } = onTheField(5);
    runner.position.set(5, 0, 0);
    game.interact(runner);
    let seconds = 0;
    while (game.active && seconds < 300) {
      step();
      seconds += DT;
    }
    expect([count('lost'), count('goal')]).toEqual([1, 0]);
    expect(seconds).toBeGreaterThan(15);
  });

  it('goes on without anybody: Tèo shoots at Bờm, and it counts for nothing', () => {
    const { game, runner, step, count } = onTheField(9);
    runner.position.set(12, 0, 4);
    for (let i = 0; i < 60 / DT; i += 1) step();
    expect(count('kick')).toBeGreaterThan(3);
    expect([game.active, game.count, count('goal'), count('done')]).toEqual([false, 0, 0, 0]);
    // With nobody in sight nobody moves.
    runner.position.set(300, 0, 0);
    const { x, z } = game.striker;
    for (let i = 0; i < 5 / DT; i += 1) step();
    expect([game.striker.x, game.striker.z]).toEqual([x, z]);
  });
});
