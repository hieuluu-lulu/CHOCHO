import { describe, expect, it } from 'vitest';
import type { AnimalPlacement } from '../../src/data/animals';
import { DOG_AI_CONFIG } from '../../src/data/dogs';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import { SANDAL_CONFIG } from '../../src/data/sandals';
import type { Sandal } from '../../src/game/entities/Sandals/Sandal';
import type { Solid } from '../../src/game/physics/Solid';
import type { Bystander } from '../../src/game/systems/SandalSystem';
import { createRandom } from '../../src/utils/createRandom';
import {
  DT,
  MUC,
  MUC_HOME,
  NOWHERE,
  ROUTE,
  SAFE_ZONE,
  setupField,
  VANG,
  VANG_HOME,
} from './encounterField';

const { clearance, freeRange, pickupRadius, provokeRadius, returnTime, settleTime, shortfall } =
  SANDAL_CONFIG;
/** Looking north, along negative z. */
const NORTH = 0;

type Field = ReturnType<typeof setupField>;

const first = ({ sandals }: Field): Sandal => {
  const [sandal] = sandals.sandals;
  if (!sandal) throw new Error('No sandal');
  return sandal;
};

/** Throws one and steps until it lies. */
function throwAndLand(field: Field, aimYaw = NORTH): Sandal {
  const { sandals, player, until } = field;
  const before = sandals.sandals.filter(({ state }) => state === 'worn').length;
  expect(sandals.throw(player.position, aimYaw)).not.toBeNull();
  const thrown = sandals.sandals.find(({ state }) => state === 'flying');
  if (!thrown) throw new Error('Nothing flies');
  expect(sandals.worn).toBe(before - 1);
  until('it lands', () => thrown.state !== 'flying', 3);
  return thrown;
}

/** Stands the player east of a dog, the given distance away, until the dog has seen them. */
function face(field: Field, id: string, distance: number): void {
  const { dog, stand, until } = field;
  until(`${id} sees the player`, () => {
    const { x, z } = dog(id).body.position;
    stand(x + distance, z);
    return dog(id).brain.seesPlayer;
  });
}

/** Whether a sandal in the air is closer to any dog than it may ever be. */
function crowds(field: Field, sandal: Sandal): boolean {
  if (sandal.state !== 'flying') return false;
  return field.dogs.dogs.some(({ body, profile }) => {
    if (sandal.position.y > profile.height + clearance) return false;
    const distance = Math.hypot(
      sandal.position.x - body.position.x,
      sandal.position.z - body.position.z,
    );
    return distance < profile.radius + clearance - 1e-6;
  });
}

describe('throwing a sandal', () => {
  it('sends it where the thrower looks when no dog is near, in an arc, and leaves it there', () => {
    const field = setupField();
    const { sandals, player, step } = field;
    expect(sandals.worn).toBe(2);
    expect(sandals.throw(player.position, NORTH)).toBeCloseTo(NORTH);
    const sandal = first(field);
    let highest = 0;
    let steps = 0;
    while (sandal.state === 'flying') {
      step();
      highest = Math.max(highest, sandal.position.y);
      steps += 1;
      if (steps > 200) throw new Error('Still in the air');
    }
    expect(highest).toBeGreaterThan(SANDAL_CONFIG.releaseHeight + 0.2);
    expect(steps * DT).toBeGreaterThan(SANDAL_CONFIG.flightTime[0] - DT);
    expect(steps * DT).toBeLessThan(SANDAL_CONFIG.flightTime[1] + 0.2);
    expect(sandal.state).toBe('lying');
    expect(sandal.position.x).toBeCloseTo(NOWHERE.x, 1);
    expect(sandal.position.y).toBe(0);
    expect(NOWHERE.z - sandal.position.z).toBeCloseTo(freeRange, 0);
    // Nobody was near: nothing came of it but the throw.
    expect(field.events).toEqual(['thrown']);
    expect(field.encounters.kind).toBe('none');
  });

  it('has two to throw, not both at once, and then none', () => {
    const field = setupField();
    const { sandals, player, run } = field;
    expect(sandals.throw(player.position, NORTH)).not.toBeNull();
    expect(sandals.throw(player.position, NORTH)).toBeNull();
    run(SANDAL_CONFIG.cooldown + DT);
    expect(sandals.throw(player.position, NORTH + 1)).not.toBeNull();
    run(SANDAL_CONFIG.cooldown + DT);
    expect(sandals.throw(player.position, NORTH)).toBeNull();
    expect(sandals.worn).toBe(0);
  });

  it('is picked up by walking over it, once it has come to rest', () => {
    const field = setupField();
    const { sandals, stand, step, run } = field;
    const sandal = throwAndLand(field);
    const { x, z } = sandal.position;
    stand(x + pickupRadius + 0.1, z);
    run(settleTime + 0.2);
    expect(sandal.state).toBe('lying');
    stand(x + pickupRadius - 0.1, z);
    step();
    expect([sandal.state, sandals.worn]).toEqual(['worn', 2]);
  });

  it('does not jump back onto a foot that is still next to it', () => {
    const field = setupField({ solids: [wall(NOWHERE.x, NOWHERE.z - 0.6)] });
    const { run } = field;
    // Thrown at a wall right in front: it drops at the thrower's feet.
    const sandal = throwAndLand(field);
    expect(Math.hypot(sandal.position.x - NOWHERE.x, sandal.position.z - NOWHERE.z)).toBeLessThan(
      pickupRadius,
    );
    expect(sandal.state).toBe('lying');
    run(settleTime + DT);
    expect(sandal.state).toBe('worn');
  });

  it('comes back by itself after a while, wherever it went', () => {
    const field = setupField();
    const { sandals, run } = field;
    throwAndLand(field);
    run(returnTime - 1);
    expect(sandals.worn).toBe(1);
    run(1.1);
    expect(sandals.worn).toBe(2);
  });

  it('stops at a wall and drops down along it', () => {
    const field = setupField({ solids: [wall(NOWHERE.x, NOWHERE.z - 3)] });
    const sandal = throwAndLand(field);
    expect(sandal.position.z).toBeGreaterThan(NOWHERE.z - 3);
    expect(sandal.position.y).toBe(0);
    expect(field.world.isCircleFree(sandal.position.x, sandal.position.z, 0.05, 0, 1)).toBe(true);
  });

  it('stays on top of what it lands on, where no dog cares and the player has to climb', () => {
    const crate: Solid = {
      kind: 'box',
      x: NOWHERE.x,
      z: NOWHERE.z - freeRange,
      halfX: 1,
      halfZ: 1,
      yaw: 0,
      minY: 0,
      maxY: 0.8,
    };
    const field = setupField({ solids: [crate] });
    const { sandals, stand, run } = field;
    const sandal = throwAndLand(field);
    expect(sandal.position.y).toBeCloseTo(0.8);
    stand(sandal.position.x, sandal.position.z, 0.8);
    run(settleTime + DT);
    expect(sandals.worn).toBe(2);
  });

  it('is all back on the feet after a reset', () => {
    const field = setupField();
    throwAndLand(field);
    field.sandals.reset();
    expect(field.sandals.sandals.map(({ state }) => state)).toEqual(['worn', 'worn']);
    const info: Record<string, number | string | boolean> = {};
    field.sandals.describe(info);
    expect(info).toMatchObject({ sandals: 2, 'sandals.states': 'worn,worn' });
  });
});

describe('a sandal and a dog at peace', () => {
  it('lands short of a dog that sees the thrower, and sets it off as teasing does', () => {
    const field = setupField();
    const { dog, encounters, player, log, until } = field;
    face(field, 'vang', 8);
    // Further than a wave reaches.
    expect(field.interactions.action).toBeNull();
    const sandal = throwAndLand(field, NORTH);
    const vang = dog('vang').body.position;
    const gap = Math.hypot(sandal.position.x - vang.x, sandal.position.z - vang.z);
    expect(gap).toBeGreaterThan(VANG.radius + clearance + 0.1);
    expect(gap).toBeLessThan(provokeRadius);
    // On the thrower's side of the dog.
    expect(sandal.position.x).toBeGreaterThan(vang.x);
    expect(log.at(-1)).toBe('vang IDLE>BARK_REACT:teased');
    expect(field.events).toEqual(['thrown', 'provoked']);
    expect(encounters.warningIsPromise).toBe(true);
    until('the chase', () => encounters.kind === 'escape', 3);
    expect(player.position.x).toBeGreaterThan(vang.x + ENCOUNTER_CONFIG.teaseRange);
  });

  it('goes past the side of a dog that stands too close to throw short of', () => {
    const field = setupField();
    face(field, 'vang', 1.6);
    const sandal = throwAndLand(field);
    const vang = field.dog('vang').body.position;
    expect(Math.hypot(sandal.position.x - vang.x, sandal.position.z - vang.z)).toBeCloseTo(
      shortfall,
      0,
    );
    expect(field.events).toContain('provoked');
  });

  it('means nothing to a dog that cannot be teased: one that rests after a game, or a safe thrower', () => {
    const resting = setupField();
    resting.teaseVang();
    resting.until('the chase', () => resting.encounters.kind === 'escape', 5);
    resting.stand(SAFE_ZONE.maxX - 1, 0);
    resting.until('safe', () => resting.results.length === 1, 2);
    resting.stand(NOWHERE.x, NOWHERE.z);
    resting.until('Vàng is home', () => resting.dog('vang').brain.state === 'IDLE', 30);
    const safe = setupField();
    // From inside the safe zone, at a dog that is just outside it.
    safe.stand(SAFE_ZONE.maxX - 0.5, 0);
    safe.run(0.5);
    for (const field of [resting, safe]) {
      field.events.length = 0;
      const { x, z } = field.dog('vang').body.position;
      field.sandals.throw({ x: x + 6, y: 0, z }, Math.PI / 2);
      field.run(1.5);
      expect(field.events).toEqual(['thrown']);
      expect(field.dog('vang').brain.state).toBe('IDLE');
      field.sandals.reset();
    }
  });

  it('is fetched by a dog that runs, which makes off with it along its route', () => {
    const field = setupField();
    const { dog, encounters, sandals, log, until, stand, run } = field;
    face(field, 'muc', 8);
    const sandal = throwAndLand(field);
    expect(log.at(-1)).toBe('muc IDLE>INSPECT_SANDAL:curious');
    expect(encounters.kind).toBe('none');
    until('Mực has it', () => sandal.state === 'carried', 3);
    expect(log.at(-1)).toBe('muc INSPECT_SANDAL>FLEE_PLAYER:snatched');
    expect([encounters.kind, encounters.dog?.profile.id]).toEqual(['pursuit', 'muc']);
    expect(sandals.worn).toBe(1);

    // In its mouth, wherever it runs, and too far from the thrower's feet to be picked up.
    for (let i = 0; i < 60; i += 1) {
      field.step();
      const { position } = dog('muc').body;
      expect(
        Math.hypot(sandal.position.x - position.x, sandal.position.z - position.z),
      ).toBeLessThan(MUC.radius + 0.3);
      expect(sandal.position.y).toBeGreaterThan(0.2);
    }
    stand(dog('muc').body.position.x, dog('muc').body.position.z + 0.3);
    run(settleTime + 0.1);
    expect(sandal.state).toBe('carried');

    // Whoever runs its round gets the sandal back at the finish.
    for (const marker of ROUTE.markers) {
      stand(marker.x, marker.z);
      run(0.1);
    }
    expect(field.results.at(-1)?.outcome).toBe('pursuit-complete');
    expect(sandal.state).toBe('lying');
    expect(sandal.position.y).toBe(0);
    const finish = ROUTE.markers.at(-1) ?? MUC_HOME;
    expect(Math.hypot(sandal.position.x - finish.x, sandal.position.z - finish.z)).toBeLessThan(12);
    stand(sandal.position.x, sandal.position.z);
    run(settleTime + DT);
    expect(sandals.worn).toBe(2);
  });

  it('is dropped where the dog gives up, when nobody follows it', () => {
    const field = setupField();
    const { dog, sandals, until, stand } = field;
    face(field, 'muc', 8);
    const sandal = throwAndLand(field);
    until('Mực has it', () => sandal.state === 'carried', 3);
    stand(NOWHERE.x, NOWHERE.z);
    until('time is up', () => field.results.length === 1, ROUTE.timeLimit + 2);
    expect(field.results[0]?.outcome).toBe('pursuit-timeout');
    expect(sandal.state).toBe('lying');
    const { position } = dog('muc').body;
    expect(Math.hypot(sandal.position.x - position.x, sandal.position.z - position.z)).toBeLessThan(
      1,
    );
    // It is far away, and comes back by itself.
    until('it is back', () => sandals.worn === 2, returnTime + 1);
  });
});

describe('a sandal and a dog that gives chase', () => {
  /** Vàng is after the player, who runs east ahead of it. */
  function chased() {
    const field = setupField();
    field.teaseVang();
    field.until('the chase', () => field.encounters.kind === 'escape', 5);
    for (let i = 0; i < 60; i += 1) field.walkTowards(40, 0, 6);
    expect(field.encounters.kind).toBe('escape');
    return field;
  }

  it('is thrown to the side of its way, wherever the thrower looks, and takes its mind off the chase', () => {
    const field = chased();
    const { dog, encounters, results, log } = field;
    const vang = dog('vang');
    const before = vang.body.position.clone();
    // Thrown while looking away from the dog.
    const sandal = throwAndLand(field, -Math.PI / 2);
    expect(log.at(-1)).toBe('vang CHASE_PLAYER>INSPECT_SANDAL:distracted');
    expect(field.events).toEqual(['thrown', 'lured']);
    // Beside its way, not on it.
    expect(Math.abs(sandal.position.z - before.z)).toBeGreaterThan(1.5);
    expect(encounters.kind).toBe('none');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ outcome: 'escaped-distracted', dog: 'Vàng' });
    expect(results[0]?.score).toBeGreaterThanOrEqual(ENCOUNTER_CONFIG.escapeScore);
    expect(results[0]?.points).toBe(results[0]?.score);
  });

  it('is sniffed at for a while, after which the dog has had its run and goes home', () => {
    const field = chased();
    const { dog, until, run, log } = field;
    const sandal = throwAndLand(field);
    const vang = dog('vang');
    until(
      'Vàng stands over it',
      () => vang.navigator.status !== 'moving' && vang.body.speed < 0.1,
      4,
    );
    const nose = Math.hypot(
      sandal.position.x - vang.body.position.x,
      sandal.position.z - vang.body.position.z,
    );
    expect(nose).toBeLessThan(0.9);
    expect(nose).toBeGreaterThan(0.3);
    expect(vang.brain.state).toBe('INSPECT_SANDAL');
    run(VANG.sniffDuration + 0.2);
    expect(log.at(-1)).toBe('vang INSPECT_SANDAL>COOLDOWN:lost-interest-in-sandal');
    // The sandal is the player's again for the taking, right under its nose.
    expect(sandal.state).toBe('lying');
    // It does not chase again, whoever walks up to it.
    field.stand(vang.body.position.x + 1.5, vang.body.position.z);
    until('home', () => vang.brain.state === 'IDLE', 30);
    expect(log.filter((entry) => entry.includes('>CHASE_PLAYER'))).toHaveLength(1);
  });
});

describe('a sandal out of reach', () => {
  it('means nothing to a dog when it lies on top of something', () => {
    // A crate where the sandal comes down, low enough for Vàng to see the thrower over it.
    const crate: Solid = {
      kind: 'box',
      x: VANG_HOME.x + 1.6,
      z: VANG_HOME.z,
      halfX: 0.8,
      halfZ: 0.9,
      yaw: 0,
      minY: 0,
      maxY: 0.6,
    };
    expect(crate.maxY).toBeGreaterThan(DOG_AI_CONFIG.reachHeight);
    const field = setupField({ solids: [crate] });
    field.stand(VANG_HOME.x + 8, VANG_HOME.z);
    field.until('Vàng sees the player', () => field.dog('vang').brain.seesPlayer, 2);
    const sandal = throwAndLand(field);
    expect(sandal.position.y).toBeCloseTo(0.6);
    field.run(1);
    expect(field.events).toEqual(['thrown']);
    expect(field.dog('vang').brain.state).not.toBe('BARK_REACT');
  });
});

describe('never at a dog', () => {
  it('keeps every sandal in the air clear of every dog, however they run', () => {
    const random = createRandom(12);
    const field = setupField();
    const { sandals, player, dog, step } = field;
    let throws = 0;
    let closest = Infinity;
    for (let stepIndex = 0; stepIndex < 60 * 240; stepIndex += 1) {
      // The thrower hovers around one dog or the other, and throws whenever there is one to throw.
      if (stepIndex % 45 === 0) {
        const target = dog(random() < 0.6 ? 'vang' : 'muc').body.position;
        const angle = random() * Math.PI * 2;
        const distance = 0.8 + random() * 9;
        field.stand(target.x + Math.cos(angle) * distance, target.z + Math.sin(angle) * distance);
      }
      if (stepIndex % 20 === 0 && sandals.throw(player.position, random() * Math.PI * 2) !== null)
        throws += 1;
      if (stepIndex % 600 === 599) field.interactions.trigger(player.position);
      step();
      for (const sandal of sandals.sandals) {
        expect(crowds(field, sandal), `step ${String(stepIndex)}`).toBe(false);
        if (sandal.state !== 'flying') continue;
        for (const { body } of field.dogs.dogs) {
          closest = Math.min(
            closest,
            Math.hypot(sandal.position.x - body.position.x, sandal.position.z - body.position.z),
          );
        }
      }
    }
    expect(throws).toBeGreaterThan(25);
    // It did come close: the rule was needed, and held.
    expect(closest).toBeLessThan(2);
    expect(field.events).toContain('provoked');
    expect(field.events).toContain('lured');
  });

  it('is pushed aside in mid-air when a dog runs into its way', () => {
    const field = setupField();
    const { sandals, player, dog, step } = field;
    field.stand(VANG_HOME.x + 20, VANG_HOME.z + 20);
    // Thrown straight over where Vàng sits, from out of its sight.
    const from = { x: VANG_HOME.x + 3, y: 0, z: VANG_HOME.z };
    expect(sandals.throw(from, Math.PI / 2)).not.toBeNull();
    const sandal = first(field);
    while (sandal.state === 'flying') {
      step();
      expect(crowds(field, sandal)).toBe(false);
    }
    const vang = dog('vang').body.position;
    expect(
      Math.hypot(sandal.position.x - vang.x, sandal.position.z - vang.z),
    ).toBeGreaterThanOrEqual(VANG.radius + clearance - 1e-6);
    expect(player.position.x).toBe(VANG_HOME.x + 20);
  });
});

describe('never at any other animal', () => {
  const animal = (field: Field, index: number): Bystander => {
    const found = field.bystanders[index];
    if (!found) throw new Error(`No animal ${String(index)}`);
    return found;
  };
  /** Far from both dogs, close together, and more of them than in any yard of the village. */
  const YARD = { minX: -9, maxX: 9, minZ: 21, maxZ: 39 };
  const ANIMALS: readonly AnimalPlacement[] = [
    {
      kind: 'buffalo',
      range: YARD,
      members: [
        { x: -5, z: 25, scale: 1 },
        { x: 5, z: 35, scale: 0.62 },
      ],
    },
    { kind: 'chicken', range: YARD, count: 8, rooster: true },
    {
      kind: 'duck',
      route: [
        [-6, 23],
        [6, 23],
        [6, 37],
        [-6, 37],
      ],
      count: 6,
    },
    {
      kind: 'egret',
      riding: 0,
      spots: [
        [-7, 30],
        [7, 27],
      ],
    },
  ];

  it('keeps every sandal in the air clear of buffaloes, hens, ducks and egrets', () => {
    const random = createRandom(23);
    const field = setupField({ animals: ANIMALS });
    const { sandals, bystanders, player, step } = field;
    expect(bystanders).toHaveLength(2 + 8 + 6 + 1);
    let throws = 0;
    let least = Infinity;
    let near = 0;
    for (let stepIndex = 0; stepIndex < 60 * 100; stepIndex += 1) {
      // The thrower turns up beside one animal after the other and throws straight at it.
      if (stepIndex % 60 === 0) {
        sandals.reset();
        const { body, radius } = animal(field, Math.floor(random() * bystanders.length));
        const angle = random() * Math.PI * 2;
        const distance = radius + 0.4 + random() * 6;
        const [x, z] = [body.x + Math.cos(angle) * distance, body.z + Math.sin(angle) * distance];
        // Nobody stands inside another animal.
        const free = bystanders.every(
          (other) => Math.hypot(other.body.x - x, other.body.z - z) >= 0.39 + other.radius,
        );
        if (free) field.stand(x, z);
        if (free && sandals.throw(player.position, Math.atan2(x - body.x, z - body.z)) !== null)
          throws += 1;
      }
      step();
      for (const sandal of sandals.sandals) {
        if (sandal.state !== 'flying') continue;
        const { x, y, z } = sandal.position;
        for (const { body, radius, height } of bystanders) {
          if (y > body.y + height || y < body.y) continue;
          const gap = Math.hypot(x - body.x, z - body.z) - radius;
          if (gap < clearance + 0.3) near += 1;
          least = Math.min(least, gap);
        }
      }
    }
    expect(throws).toBeGreaterThan(40);
    // They were in the way often, and never touched, nor nearly.
    expect(near).toBeGreaterThan(200);
    expect(least).toBeGreaterThan(clearance * 0.8);
  });

  it('is thrown the other way by whoever stands at the flank of a buffalo', () => {
    const field = setupField({ animals: ANIMALS });
    const { body } = animal(field, 0);
    field.stand(body.x + 1.2, body.z);
    // Looking west, at the buffalo; the sandal and the thrower's look go east.
    const yaw = field.sandals.throw(field.player.position, Math.PI / 2);
    expect(yaw).toBeCloseTo(-Math.PI / 2, 1);
  });
});

/** A wall across the way north, two metres high. */
function wall(x: number, z: number): Solid {
  return { kind: 'box', x, z, halfX: 3, halfZ: 0.15, yaw: 0, minY: 0, maxY: 2 };
}
