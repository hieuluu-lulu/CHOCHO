import { describe, expect, it, vi } from 'vitest';
import { DOG_AI_CONFIG, DOG_PROFILES } from '../../src/data/dogs';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import type { Dog, DogPlacement } from '../../src/game/entities/Dog/Dog';
import { DOG_TRANSITIONS } from '../../src/game/entities/Dog/DogBrain';
import type { DogState } from '../../src/game/entities/Dog/DogState';
import { DogAISystem } from '../../src/game/systems/DogAISystem';
import { PRACTICE_YARD_DOGS } from '../../src/game/world/practiceYardDogs';
import { createRandom } from '../../src/utils/createRandom';
import { createPracticeYardNav } from './practiceYardNav';

const DT = 1 / 60;
const { stepHeight, fleeComfortDistance, perceptionInterval } = DOG_AI_CONFIG;
/** Outside the yard, far beyond what any dog sees. */
const FAR_AWAY = { x: 0, z: -40 };
/** Inside of the yard walls. */
const YARD = { minX: -10.85, maxX: 10.85, minZ: 0.15, maxZ: 21.85 };
/** In the open, 3.5 m from where Vàng lives: inside the radius at which it gives chase. */
const NEAR_VANG = { x: -3, z: 17 };
/** 3.9 m from where Mực lives, on the yard side: its way out leads behind the alley wall. */
const NEAR_MUC = { x: 3, z: 5.5 };
/** 3.4 m from where Mực lives, by the gate: its way out leads along the open front wall. */
const WEST_OF_MUC = { x: 2.2, z: 2.6 };

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

interface Options {
  readonly seed?: number;
  readonly placements?: readonly DogPlacement[];
  /** Whether dogs have to stay inside the yard walls; a player can push them out of the gate. */
  readonly fenced?: boolean;
}

function setup({ seed = 1, placements = PRACTICE_YARD_DOGS, fenced = true }: Options = {}) {
  const { world, nav } = createPracticeYardNav();
  const log: string[] = [];
  const stamps: { id: string; change: string; time: number }[] = [];
  let time = 0;
  const system = new DogAISystem(world, nav, placements, seed, (dog, from, to, reason) => {
    log.push(`${dog.profile.id} ${from}>${to}:${reason}`);
    stamps.push({ id: dog.profile.id, change: `${from}>${to}`, time });
  });
  const player = { position: { ...FAR_AWAY, y: 0 }, horizontalSpeed: 0 };
  const dog = (id: string): Dog => {
    const found = system.dogs.find(({ profile }) => profile.id === id);
    if (!found) throw new Error(`No dog ${id}`);
    return found;
  };

  /** One step, after which every dog has to have moved the way a dog can. */
  const step = (): void => {
    const before = system.dogs.map(({ body }) => ({
      x: body.position.x,
      z: body.position.z,
      facing: body.facing,
      speed: body.speed,
    }));
    system.update(DT, player);
    time += DT;

    system.dogs.forEach(({ profile, body }, index) => {
      const was = before[index];
      if (!was) return;
      const { x, y, z } = body.position;
      const where = `${profile.id} at ${x.toFixed(2)}, ${z.toFixed(2)} after ${time.toFixed(2)} s`;
      const fail = (problem: string): never => {
        throw new Error(`${problem}: ${where}\n${log.slice(-6).join('\n')}`);
      };
      if (y !== 0) fail('Left the ground');
      if (!world.isCircleFree(x, z, profile.radius - 0.03, stepHeight, profile.height))
        fail('Inside something solid');
      if (fenced && (x < YARD.minX || x > YARD.maxX || z < YARD.minZ || z > YARD.maxZ))
        fail('Outside the yard');
      // Its own legs, plus a step aside for the player and one for another dog.
      if (Math.hypot(x - was.x, z - was.z) > profile.runSpeed * DT + 0.2 + 1e-6) fail('Jumped');
      if (body.speed > profile.runSpeed + 1e-6) fail('Too fast');
      if (body.speed - was.speed > profile.acceleration * DT + 1e-6) fail('Sped up too fast');
      if (Math.abs(wrap(body.facing - was.facing)) > profile.turnRate * DT + 1e-6)
        fail('Turned too fast');
    });
  };
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) step();
  };
  /** Steps until `condition` holds and returns the seconds that took. */
  const until = (description: string, condition: () => boolean, limit = 60): number => {
    const start = time;
    while (!condition()) {
      step();
      if (time - start > limit) throw new Error(`Never ${description}\n${log.join('\n')}`);
    }
    return time - start;
  };
  const place = (spot: { x: number; z: number }, y = 0): void => {
    Object.assign(player.position, { x: spot.x, y, z: spot.z });
    player.horizontalSpeed = 0;
  };
  /** Moves the player in a straight line at a speed, climbing or dropping evenly on the way. */
  const move = (x: number, z: number, speed: number, y = player.position.y): void => {
    const { position } = player;
    const from = { ...position };
    const steps = Math.max(Math.ceil(Math.hypot(x - from.x, z - from.z) / (speed * DT)), 1);
    player.horizontalSpeed = speed;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      position.x = from.x + (x - from.x) * t;
      position.y = from.y + (y - from.y) * t;
      position.z = from.z + (z - from.z) * t;
      step();
    }
    player.horizontalSpeed = 0;
  };
  const distance = (id: string): number => {
    const { position } = dog(id).body;
    return Math.hypot(position.x - player.position.x, position.z - player.position.z);
  };
  const fromHome = (id: string): number => {
    const { body, home } = dog(id);
    return Math.hypot(body.position.x - home.x, body.position.z - home.z);
  };
  const logOf = (id: string): string[] =>
    log.filter((entry) => entry.startsWith(`${id} `)).map((entry) => entry.slice(id.length + 1));
  const state = (id: string): DogState => dog(id).brain.state;

  return {
    world,
    system,
    player,
    log,
    stamps,
    dog,
    step,
    run,
    until,
    place,
    move,
    distance,
    fromHome,
    logOf,
    state,
    now: () => time,
  };
}

describe('dogs left alone', () => {
  it('rest and stroll around their homes, and nothing else', () => {
    const { system, log, step, fromHome } = setup();
    const farthest = { vang: 0, muc: 0 };
    for (let i = 0; i < 60 * 180; i += 1) {
      step();
      farthest.vang = Math.max(farthest.vang, fromHome('vang'));
      farthest.muc = Math.max(farthest.muc, fromHome('muc'));
    }
    for (const { profile } of system.dogs) {
      const strolls = log.filter((entry) => entry === `${profile.id} IDLE>WANDER:rested`);
      const returns = log.filter((entry) => entry === `${profile.id} WANDER>IDLE:arrived`);
      expect(strolls.length, profile.id).toBeGreaterThan(8);
      expect(strolls.length - returns.length, profile.id).toBeLessThanOrEqual(1);
    }
    expect(log.length).toBe(
      log.filter((entry) => /IDLE>WANDER:rested|WANDER>IDLE:arrived/.test(entry)).length,
    );
    expect(farthest.vang).toBeGreaterThan(1);
    expect(farthest.vang).toBeLessThanOrEqual(DOG_PROFILES.vang.homeRadius + 0.05);
    expect(farthest.muc).toBeGreaterThan(1);
    expect(farthest.muc).toBeLessThanOrEqual(DOG_PROFILES.muc.homeRadius + 0.05);
  });

  it('do exactly the same again for the same seed, and something else for another', () => {
    const trace = (seed: number): string => {
      const { system, log, run } = setup({ seed });
      run(60);
      const spots = system.dogs.map(({ body }) => [body.position.x, body.position.z, body.facing]);
      return JSON.stringify([log, spots]);
    };
    expect(trace(5)).toBe(trace(5));
    expect(trace(5)).not.toBe(trace(6));
  });
});

describe('Vàng, who chases', () => {
  const VANG = DOG_PROFILES.vang;
  const CATCH = VANG.radius + PLAYER_CONFIG.radius + DOG_AI_CONFIG.catchGap;

  it('warns, chases, catches, calms down and goes home', () => {
    const { place, until, state, logOf, distance, fromHome, dog, player } = setup();
    place(NEAR_VANG);
    until('noticed', () => state('vang') === 'NOTICE_PLAYER', 1);
    // From the first look to the start of the chase the player has time to back off.
    const warning = until('chasing', () => state('vang') === 'CHASE_PLAYER', 5);
    expect(warning).toBeCloseTo(VANG.reactionDelay + VANG.barkDuration, 1);

    const chase = until('done chasing', () => state('vang') !== 'CHASE_PLAYER', 10);
    expect(chase).toBeLessThan(2);
    // Right behind the player, not inside, and with the seat of their shorts between its teeth.
    expect(state('vang')).toBe('TUG');
    expect(distance('vang')).toBeLessThanOrEqual(CATCH);
    expect(distance('vang')).toBeGreaterThan(VANG.radius + PLAYER_CONFIG.radius - 0.01);
    expect(Math.abs(dog('vang').body.bearingTo(player.position.x, player.position.z))).toBeLessThan(
      0.5,
    );

    until('torn', () => state('vang') === 'COOLDOWN', 3);
    expect(dog('vang').brain.hasTrophy).toBe(true);
    until('calm', () => state('vang') === 'RETURN_HOME', 5);
    // The player is still there; on its way home the dog does not care.
    until('home', () => state('vang') === 'IDLE', 15);
    expect(fromHome('vang')).toBeLessThanOrEqual(DOG_AI_CONFIG.arriveDistance + 0.01);
    expect(logOf('vang')).toEqual([
      'IDLE>NOTICE_PLAYER:noticed-player',
      'NOTICE_PLAYER>BARK_REACT:alerted',
      'BARK_REACT>CHASE_PLAYER:provoked',
      'CHASE_PLAYER>TUG:caught',
      'TUG>COOLDOWN:tore',
      'COOLDOWN>RETURN_HOME:calmed',
      'RETURN_HOME>IDLE:arrived',
    ]);
  });

  it('only barks at a player who keeps out of the radius at which it gives chase', () => {
    const { place, until, state, logOf, fromHome } = setup();
    // Six meters from its home: noticed, but not close enough.
    place({ x: -1, z: 15.5 });
    until('barking', () => state('vang') === 'BARK_REACT', 2);
    until('home again', () => state('vang') === 'IDLE', 20);
    expect(logOf('vang').slice(0, 4)).toEqual([
      'IDLE>NOTICE_PLAYER:noticed-player',
      'NOTICE_PLAYER>BARK_REACT:alerted',
      'BARK_REACT>COOLDOWN:kept-distance',
      'COOLDOWN>RETURN_HOME:calmed',
    ]);
    expect(fromHome('vang')).toBeLessThan(0.5);
  });

  it('cannot follow a player up the stairs: it bays from below until it tires', () => {
    const { place, move, until, state, logOf, dog, player, distance, fromHome } = setup();
    place(NEAR_VANG);
    until('chasing', () => state('vang') === 'CHASE_PLAYER', 5);
    // To the foot of the stairs, up them and onto the terrace.
    move(-8, 12.2, PLAYER_CONFIG.sprintSpeed);
    move(-8, 11.45, PLAYER_CONFIG.sprintSpeed);
    move(-8, 9.45, PLAYER_CONFIG.walkSpeed, 1);
    move(-8, 8, PLAYER_CONFIG.walkSpeed);

    const { body, navigator } = dog('vang');
    until('as close as it gets', () => navigator.status === 'blocked', 6);
    until('standing', () => body.speed === 0, 2);
    expect(state('vang')).toBe('CHASE_PLAYER');
    // Looking up at the player from the ground.
    expect(Math.abs(body.bearingTo(player.position.x, player.position.z))).toBeLessThan(0.2);
    expect(distance('vang')).toBeGreaterThan(1);
    expect(body.position.y).toBe(0);

    until('tired', () => state('vang') === 'COOLDOWN', VANG.chaseDuration);
    until('home', () => state('vang') === 'IDLE', 30);
    expect(logOf('vang').slice(2)).toEqual([
      'BARK_REACT>CHASE_PLAYER:provoked',
      'CHASE_PLAYER>COOLDOWN:tired',
      'COOLDOWN>RETURN_HOME:calmed',
      'RETURN_HOME>IDLE:arrived',
    ]);
    expect(fromHome('vang')).toBeLessThan(0.5);
  });

  it('searches where it lost the player, picks the chase up again, and gives up in the end', () => {
    const { place, until, run, state, logOf, dog, fromHome } = setup();
    place(NEAR_VANG);
    until('chasing', () => state('vang') === 'CHASE_PLAYER', 5);
    run(0.3);
    place(FAR_AWAY);
    until('searching', () => state('vang') === 'SEARCH', 3);
    const { position } = dog('vang').body;
    until('looking around', () => dog('vang').body.speed === 0, 5);
    // Where the player was last seen.
    expect(Math.hypot(position.x - NEAR_VANG.x, position.z - NEAR_VANG.z)).toBeLessThan(1.2);

    place({ x: 0, z: 15 });
    until('chasing again', () => state('vang') === 'CHASE_PLAYER', 1);
    run(0.3);
    place(FAR_AWAY);
    until('searching again', () => state('vang') === 'SEARCH', 3);
    until('home', () => state('vang') === 'IDLE', 40);
    expect(logOf('vang').slice(2)).toEqual([
      'BARK_REACT>CHASE_PLAYER:provoked',
      'CHASE_PLAYER>SEARCH:lost-sight',
      'SEARCH>CHASE_PLAYER:found',
      'CHASE_PLAYER>SEARCH:lost-sight',
      'SEARCH>RETURN_HOME:gave-up',
      'RETURN_HOME>IDLE:arrived',
    ]);
    expect(fromHome('vang')).toBeLessThan(0.5);
  });

  it('lets go of a player who is back at the safe spot', () => {
    const { system, place, until, state, logOf } = setup();
    place(NEAR_VANG);
    until('chasing', () => state('vang') === 'CHASE_PLAYER', 5);
    system.releasePlayer();
    expect(logOf('vang').at(-1)).toBe('CHASE_PLAYER>RETURN_HOME:player-safe');
    until('home', () => state('vang') === 'IDLE', 15);
    expect(logOf('vang').at(-1)).toBe('RETURN_HOME>IDLE:arrived');
  });
});

describe('Mực, who runs', () => {
  const MUC = DOG_PROFILES.muc;
  const CATCH = MUC.radius + PLAYER_CONFIG.radius + DOG_AI_CONFIG.catchGap;

  it('yelps, runs to a safe distance and looks back from there until it tires', () => {
    const { place, until, step, state, logOf, distance, dog, player, fromHome } = setup();
    place(WEST_OF_MUC);
    until('noticed', () => state('muc') === 'NOTICE_PLAYER', 1);
    expect(until('running', () => state('muc') === 'FLEE_PLAYER', 2)).toBeLessThan(
      MUC.reactionDelay + 0.5,
    );

    let nearest = Infinity;
    let farthest = 0;
    let lookedBack = false;
    const { body } = dog('muc');
    while (state('muc') === 'FLEE_PLAYER') {
      step();
      nearest = Math.min(nearest, distance('muc'));
      farthest = Math.max(farthest, distance('muc'));
      lookedBack ||=
        body.speed === 0 &&
        distance('muc') > fleeComfortDistance - 0.5 &&
        Math.abs(body.bearingTo(player.position.x, player.position.z)) < 0.2;
    }
    expect(nearest).toBeGreaterThan(3);
    expect(farthest).toBeGreaterThan(fleeComfortDistance);
    expect(lookedBack).toBe(true);
    expect(logOf('muc').at(-1)).toBe('FLEE_PLAYER>COOLDOWN:tired');

    place(FAR_AWAY);
    until('home', () => state('muc') === 'IDLE', 30);
    expect(fromHome('muc')).toBeLessThan(0.5);
    expect(logOf('muc')).toEqual([
      'IDLE>NOTICE_PLAYER:noticed-player',
      'NOTICE_PLAYER>BARK_REACT:alerted',
      'BARK_REACT>FLEE_PLAYER:provoked',
      'FLEE_PLAYER>COOLDOWN:tired',
      'COOLDOWN>RETURN_HOME:calmed',
      'RETURN_HOME>IDLE:arrived',
    ]);
  });

  it('hides out of sight, waits there, and only then goes back', () => {
    const { world, place, until, state, logOf, dog, player, distance, fromHome } = setup();
    place(NEAR_MUC);
    until('running', () => state('muc') === 'FLEE_PLAYER', 2);
    until('hidden', () => state('muc') === 'COOLDOWN', 6);
    expect(logOf('muc').at(-1)).toBe('FLEE_PLAYER>COOLDOWN:shaken-off');
    const { position } = dog('muc').body;
    const eye = { x: position.x, y: MUC.eyeHeight, z: position.z };
    const head = { ...player.position, y: PLAYER_CONFIG.height * 0.8 };
    expect(world.hasLineOfSight(eye, head)).toBe(false);
    expect(distance('muc')).toBeGreaterThan(MUC.triggerRadius);

    const hiding = until('calm', () => state('muc') === 'RETURN_HOME', 10);
    expect(hiding).toBeCloseTo(MUC.cooldownDuration, 1);
    place(FAR_AWAY);
    until('home', () => state('muc') === 'IDLE', 30);
    expect(logOf('muc').at(-1)).toBe('RETURN_HOME>IDLE:arrived');
    expect(fromHome('muc')).toBeLessThan(0.5);
  });

  it('keeps coming back to look, and running again, while the player stays where it lives', () => {
    const { place, step, logOf, distance } = setup();
    place(NEAR_MUC);
    let nearest = Infinity;
    for (let i = 0; i < 60 * 60; i += 1) {
      step();
      nearest = Math.min(nearest, distance('muc'));
    }
    // Runs, hides, waits and comes back: once every 5 s at the most.
    const runs = logOf('muc').filter((entry) => entry.endsWith('>FLEE_PLAYER:provoked'));
    expect(runs.length).toBeGreaterThan(3);
    expect(runs.length).toBeLessThanOrEqual(12);
    // It never walks up to the player on its way home.
    expect(runs).toContain('RETURN_HOME>FLEE_PLAYER:provoked');
    expect(nearest).toBeGreaterThan(3);
    expect(logOf('muc').join()).not.toContain('caught');
  });

  it('runs from a player who walks up to it after it has barked', () => {
    const { place, move, until, state, logOf, distance } = setup();
    // In view from where it lives, but too far away to make it run.
    place({ x: 0.5, z: 3 });
    until('calming down', () => state('muc') === 'COOLDOWN', 3);
    expect(logOf('muc').at(-1)).toBe('BARK_REACT>COOLDOWN:kept-distance');
    move(3.5, 2.8, PLAYER_CONFIG.walkSpeed);
    expect(logOf('muc').at(-1)).toBe('COOLDOWN>FLEE_PLAYER:provoked');
    expect(distance('muc')).toBeGreaterThan(2.5);
  });

  it.each([1, 2, 3])('is not caught by a player who walks after it (seed %i)', (seed) => {
    const { world, place, until, step, state, logOf, dog, player, distance } = setup({ seed });
    place(NEAR_MUC);
    until('running', () => state('muc') === 'FLEE_PLAYER', 2);
    const { walkSpeed, radius } = PLAYER_CONFIG;
    const free = (x: number, z: number): boolean => world.isCircleFree(x, z, radius, 0.3, 1.5);
    let nearest = Infinity;
    player.horizontalSpeed = walkSpeed;
    while (state('muc') === 'FLEE_PLAYER') {
      // Straight for the dog, sliding along whatever is in the way.
      const { position } = player;
      const target = dog('muc').body.position;
      const gap = Math.hypot(target.x - position.x, target.z - position.z);
      const stepX = ((target.x - position.x) / gap) * walkSpeed * DT;
      const stepZ = ((target.z - position.z) / gap) * walkSpeed * DT;
      if (free(position.x + stepX, position.z + stepZ)) {
        position.x += stepX;
        position.z += stepZ;
      } else if (free(position.x + stepX, position.z)) {
        position.x += stepX;
      } else if (free(position.x, position.z + stepZ)) {
        position.z += stepZ;
      }
      step();
      nearest = Math.min(nearest, distance('muc'));
    }
    expect(nearest).toBeGreaterThan(CATCH);
    expect(logOf('muc').at(-1)).not.toContain('caught');
  });
});

describe('dogs and a player who runs about at random', () => {
  /** Three minutes of a player zigzagging through the yard, walking and sprinting. */
  const play = (seed: number) => {
    const game = setup({ seed, fenced: false });
    const { world, player, step } = game;
    const random = createRandom(seed * 7919);
    const { radius, walkSpeed, sprintSpeed } = PLAYER_CONFIG;
    game.place({ x: 0, z: 13 });
    let angle = 0;
    let speed = 0;
    for (let i = 0; i < 60 * 180; i += 1) {
      if (i % 45 === 0) {
        angle = random() * Math.PI * 2;
        speed = [0, walkSpeed, sprintSpeed, sprintSpeed][Math.floor(random() * 4)] ?? 0;
      }
      const { position } = player;
      const x = position.x + Math.cos(angle) * speed * DT;
      const z = position.z + Math.sin(angle) * speed * DT;
      const stays = z > 0.6 && world.isCircleFree(x, z, radius, 0.3, 1.5);
      if (stays) Object.assign(position, { x, z });
      player.horizontalSpeed = stays ? speed : 0;
      step();
    }
    return game;
  };
  const games = [1, 2, 3, 4].map((seed) => ({ seed, game: play(seed) }));

  it('only ever change state in the ways that are listed', () => {
    for (const { game } of games) {
      for (const entry of game.log) {
        const [from, to] = (entry.split(' ')[1] ?? '').split(':')[0]?.split('>') ?? [];
        const allowed: readonly string[] = DOG_TRANSITIONS[from as DogState];
        expect(allowed, entry).toContain(to);
      }
    }
  });

  it('show both ways of reacting, and get home afterwards', () => {
    const all = games.flatMap(({ game }) => game.log);
    expect(all).toContain('vang BARK_REACT>CHASE_PLAYER:provoked');
    expect(all).toContain('vang CHASE_PLAYER>TUG:caught');
    expect(all).toContain('muc BARK_REACT>FLEE_PLAYER:provoked');
    expect(all).toContain('vang RETURN_HOME>IDLE:arrived');
    expect(all).toContain('muc RETURN_HOME>IDLE:arrived');
    for (const { seed, game } of games) {
      for (const id of ['vang', 'muc']) {
        // Every way home ends at home, save one that the end of the game may have cut short.
        const entries = game.logOf(id);
        const setOut = entries.filter((entry) => entry.includes('>RETURN_HOME:')).length;
        const arrived = entries.filter((entry) => entry === 'RETURN_HOME>IDLE:arrived').length;
        expect(setOut - arrived, `${id}, seed ${String(seed)}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('do not flip between states', () => {
    for (const { seed, game } of games) {
      for (const id of ['vang', 'muc']) {
        const changes = game.stamps.filter((stamp) => stamp.id === id);
        // Going back and forth between two states would repeat the same change in no time.
        const last = new Map<string, number>();
        for (const { change, time } of changes) {
          const gap = time - (last.get(change) ?? -Infinity);
          if (gap < 1.15)
            throw new Error(`${id}: ${change} twice in ${gap.toFixed(2)} s (seed ${String(seed)})`);
          last.set(change, time);
        }
        // Three minutes: fewer than one change a second, even with the player always around.
        expect(changes.length).toBeLessThan(180);
      }
    }
  });

  it('never fail to find the way home', () => {
    for (const { game } of games) {
      const lost = game.log.filter((entry) => /RETURN_HOME>IDLE:(blocked|timed-out)/.test(entry));
      expect(lost).toEqual([]);
    }
  });
});

describe('DogAISystem', () => {
  it('checks one line of sight per step at most, each dog once per perception interval', () => {
    const { world, run, place } = setup();
    const look = vi.spyOn(world, 'hasLineOfSight');
    place(NEAR_VANG);
    const perStep: number[] = [];
    for (let i = 0; i < 90; i += 1) {
      const before = look.mock.calls.length;
      run(DT);
      perStep.push(look.mock.calls.length - before);
    }
    expect(Math.max(...perStep)).toBe(1);
    const period = Math.round(perceptionInterval / DT);
    expect(look.mock.calls.length).toBe((90 / period) * PRACTICE_YARD_DOGS.length);
  });

  it('gives every dog its own random sequence, whatever the other dogs are', () => {
    const [vang, muc] = PRACTICE_YARD_DOGS;
    if (!vang || !muc) throw new Error('The yard has changed');
    const alone = setup({ placements: [muc] });
    const together = setup();
    alone.run(40);
    together.run(40);
    expect(alone.logOf('muc').length).toBeGreaterThan(4);
    expect(together.logOf('muc')).toEqual(alone.logOf('muc'));
    expect(together.dog('muc').body.position).toEqual(alone.dog('muc').body.position);
  });

  it('makes dogs step aside for the player instead of standing in each other', () => {
    const { place, run, dog, distance } = setup();
    const { home, profile } = dog('vang');
    place(home);
    run(0.5);
    expect(distance('vang')).toBeGreaterThanOrEqual(profile.radius + PLAYER_CONFIG.radius - 1e-6);
  });

  it('leaves a dog alone under a player who is above it', () => {
    const { place, run, dog, fromHome } = setup();
    place(dog('vang').home, DOG_PROFILES.vang.height + 0.1);
    run(0.2);
    expect(fromHome('vang')).toBe(0);
  });

  it('moves two dogs on the same spot apart', () => {
    const spot = { x: 0, z: 11, facing: 0 };
    const { run, dog } = setup({
      placements: [
        { profile: DOG_PROFILES.vang, ...spot },
        { profile: DOG_PROFILES.muc, ...spot },
      ],
    });
    run(0.5);
    const gap = dog('vang').body.position.distanceTo(dog('muc').body.position);
    expect(gap).toBeGreaterThanOrEqual(DOG_PROFILES.vang.radius + DOG_PROFILES.muc.radius - 1e-6);
  });

  it('describes every dog for the debug panel', () => {
    const { system, place, until, state } = setup();
    place(NEAR_VANG);
    until('chasing', () => state('vang') === 'CHASE_PLAYER', 5);
    const info: Record<string, number | string | boolean> = {};
    system.describe(info);
    expect(info).toMatchObject({
      'vang.state': 'CHASE_PLAYER',
      'vang.reason': 'provoked',
      'vang.sees': true,
      'vang.asleep': false,
      'vang.travel': 'moving',
      'muc.state': expect.stringMatching(/IDLE|WANDER/) as string,
      'muc.sees': false,
    });
    expect(info['vang.distance']).toBeCloseTo(3.5, 0);
    expect(Object.keys(info)).toHaveLength(18);
  });
});
